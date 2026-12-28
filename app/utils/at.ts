// Every angle must have a matching file and geometry entry.
export function at<T>(items: readonly T[], index: number): T {
	const item = items[index];
	if (item === undefined)
		throw new RangeError(`Missing gallery entry ${index} of ${items.length}`);
	return item;
}
