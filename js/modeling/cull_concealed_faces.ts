const AXIS_TO_FACE = ['west', 'down', 'north', 'east', 'up', 'south'] as const;
const EPS = 1e-5;

interface CubeRecord {
	cube: Cube;
	from: [number, number, number];
	to: [number, number, number];
	aabbMin: [number, number, number];
	aabbMax: [number, number, number];
	origin: [number, number, number];
	angle: number;
	rotAxis: number;
}

function getAngleAxis(rotation: ArrayVector3): [number, number] {
	for (let axis = 0; axis < 3; axis++) {
		if (rotation[axis] !== 0) {
			return [rotation[axis], axis];
		}
	}
	return [0, -1];
}

function rotatePoint(
	pos: [number, number, number],
	origin: [number, number, number],
	axis: number,
	angle: number,
	out: [number, number, number]
): void {
	if (angle === 0 || axis === -1) {
		out[0] = pos[0];
		out[1] = pos[1];
		out[2] = pos[2];
		return;
	}
	const rad = angle * (Math.PI / 180);
	const sin = Math.sin(rad);
	const cos = Math.cos(rad);
	const y = (axis + 1) % 3;
	const z = (axis + 2) % 3;
	out[axis] = pos[axis];
	out[y] = origin[y] + (pos[y] - origin[y]) * cos - (pos[z] - origin[z]) * sin;
	out[z] = origin[z] + (pos[z] - origin[z]) * cos + (pos[y] - origin[y]) * sin;
}

function buildCubeRecord(cube: Cube): CubeRecord {
	const inf = cube.inflate || 0;
	const from: [number, number, number] = [cube.from[0] - inf, cube.from[1] - inf, cube.from[2] - inf];
	const to: [number, number, number] = [cube.to[0] + inf, cube.to[1] + inf, cube.to[2] + inf];
	const origin: [number, number, number] = [cube.origin[0], cube.origin[1], cube.origin[2]];
	const [angle, rotAxis] = getAngleAxis(cube.rotation);

	const aabbMin: [number, number, number] = [Infinity, Infinity, Infinity];
	const aabbMax: [number, number, number] = [-Infinity, -Infinity, -Infinity];
	if (angle === 0 || rotAxis === -1) {
		aabbMin[0] = from[0]; aabbMin[1] = from[1]; aabbMin[2] = from[2];
		aabbMax[0] = to[0];   aabbMax[1] = to[1];   aabbMax[2] = to[2];
	} else {
		const tmp: [number, number, number] = [0, 0, 0];
		const corner: [number, number, number] = [0, 0, 0];
		for (let mask = 0; mask < 8; mask++) {
			corner[0] = (mask & 1) ? to[0] : from[0];
			corner[1] = (mask & 2) ? to[1] : from[1];
			corner[2] = (mask & 4) ? to[2] : from[2];
			rotatePoint(corner, origin, rotAxis, angle, tmp);
			for (let k = 0; k < 3; k++) {
				if (tmp[k] < aabbMin[k]) aabbMin[k] = tmp[k];
				if (tmp[k] > aabbMax[k]) aabbMax[k] = tmp[k];
			}
		}
	}

	return { cube, from, to, aabbMin, aabbMax, origin, angle, rotAxis };
}

function aabbOverlaps(a: CubeRecord, b: CubeRecord): boolean {
	return (
		a.aabbMin[0] <= b.aabbMax[0] + EPS && a.aabbMax[0] >= b.aabbMin[0] - EPS &&
		a.aabbMin[1] <= b.aabbMax[1] + EPS && a.aabbMax[1] >= b.aabbMin[1] - EPS &&
		a.aabbMin[2] <= b.aabbMax[2] + EPS && a.aabbMax[2] >= b.aabbMin[2] - EPS
	);
}

export function cullConcealedFaces(cubes: Cube[]): { removedFaces: number; removedCubes: number } {
	const records = cubes.map(buildCubeRecord);
	const invisibleCubes: Cube[] = [];
	let removedFaces = 0;

	const tmpFrom: [number, number, number] = [0, 0, 0];
	const tmpTo: [number, number, number] = [0, 0, 0];
	const tmpP: [number, number, number] = [0, 0, 0];

	for (let i = 0; i < records.length; i++) {
		const r1 = records[i];
		const c1 = r1.cube;

		for (let faceAxis = 0; faceAxis < 6; faceAxis++) {
			const faceKey = AXIS_TO_FACE[faceAxis];
			if (c1.faces[faceKey].texture === null) continue;

			const x = (faceAxis + 2) % 3;
			const y = faceAxis % 3;
			const z = (faceAxis + 1) % 3;
			const level = faceAxis < 3 ? r1.from[y] : r1.to[y];

			if (Math.abs(r1.to[x] - r1.from[x]) < EPS || Math.abs(r1.to[z] - r1.from[z]) < EPS) {
				c1.faces[faceKey].texture = null;
				removedFaces++;
				continue;
			}

			let planes: [number, number, number, number][] = [[r1.from[x], r1.from[z], r1.to[x], r1.to[z]]];

			for (let j = 0; j < records.length && planes.length > 0; j++) {
				if (i === j) continue;
				const r2 = records[j];
				// O(1) AABB broad-phase rejection
				if (!aabbOverlaps(r1, r2)) continue;
				if (r1.rotAxis !== r2.rotAxis && r1.angle !== 0 && r2.angle !== 0) continue;

				const c2 = r2.cube;
				if (r1.rotAxis === r2.rotAxis && r1.angle === r2.angle) {
					rotatePoint(r2.from, r2.origin, r2.rotAxis, r2.angle, tmpP);
					rotatePoint(tmpP, r1.origin, r1.rotAxis, -r1.angle, tmpFrom);
					rotatePoint(r2.to, r2.origin, r2.rotAxis, r2.angle, tmpP);
					rotatePoint(tmpP, r1.origin, r1.rotAxis, -r1.angle, tmpTo);

					const level2 = faceAxis < 3 ? tmpFrom[y] : tmpTo[y];
					if (level2 - EPS <= level && level <= level2 + EPS && c2.faces[faceKey].texture === null) {
						continue;
					}
					if (!(tmpFrom[y] - EPS <= level && level <= tmpTo[y] + EPS)) {
						continue;
					}

					const ix0 = tmpFrom[x], iz0 = tmpFrom[z], ix1 = tmpTo[x], iz1 = tmpTo[z];
					const nextPlanes: [number, number, number, number][] = [];
					for (let p = 0; p < planes.length; p++) {
						const pl = planes[p];
						if (pl[0] < ix1 - EPS && pl[2] > ix0 + EPS && pl[1] < iz1 - EPS && pl[3] > iz0 + EPS) {
							if (ix0 - EPS > pl[0]) nextPlanes.push([pl[0], pl[1], ix0, pl[3]]);
							if (iz0 - EPS > pl[1]) nextPlanes.push([Math.max(pl[0], ix0), pl[1], Math.min(pl[2], ix1), iz0]);
							if (iz1 + EPS < pl[3]) nextPlanes.push([Math.max(pl[0], ix0), iz1, Math.min(pl[2], ix1), pl[3]]);
							if (ix1 + EPS < pl[2]) nextPlanes.push([ix1, pl[1], pl[2], pl[3]]);
						} else {
							nextPlanes.push(pl);
						}
					}
					planes = nextPlanes;
				}
			}

			if (planes.length === 0) {
				c1.faces[faceKey].texture = null;
				removedFaces++;
			}
		}

		let anyVisible = false;
		for (let f = 0; f < 6; f++) {
			if (c1.faces[AXIS_TO_FACE[f]].texture !== null) {
				anyVisible = true;
				break;
			}
		}
		if (!anyVisible) invisibleCubes.push(c1);
	}

	for (let i = invisibleCubes.length - 1; i >= 0; i--) {
		invisibleCubes[i].remove();
	}

	return { removedFaces, removedCubes: invisibleCubes.length };
}

BARS.defineActions(() => {
	new Action('cull_concealed_faces', {
		name: 'Cull Concealed Faces',
		description: 'Remove hidden cube faces that are completely occluded by adjacent cubes',
		icon: 'border_outer',
		category: 'filter',
		condition: { modes: ['edit'], method: () => Cube.all.length > 1 },
		click() {
			const targets = Cube.selected.length > 1 ? Cube.selected.slice() : Cube.all.slice();
			if (targets.length < 2) return;
			const aspects = { elements: targets, uv_only: false };
			Undo.initEdit(aspects);
			const { removedFaces, removedCubes } = cullConcealedFaces(targets);
			Undo.finishEdit('Cull concealed faces', aspects);
			Canvas.updateAllFaces();
			updateSelection();
			Blockbench.showQuickMessage(`Culled ${removedFaces} faces, ${removedCubes} cubes`, 2000);
		}
	});
});

