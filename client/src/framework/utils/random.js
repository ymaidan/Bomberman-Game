/**
 * Generates an array of `count` unique random (x, y) coordinate pairs within the given ranges,
 * excluding any coordinates specified in notValidCordinate, and also returns all possible row and column indices.
 * Will throw if the area is too small to satisfy uniqueness.
 * @param {number} count - Number of unique coordinate pairs needed
 * @param {number} minX - Minimum x value (inclusive)
 * @param {number} maxX - Maximum x value (inclusive)
 * @param {number} minY - Minimum y value (inclusive)
 * @param {number} maxY - Maximum y value (inclusive)
 * @param {Array<[number, number]>} notValidCordinate - Array of [x, y] coordinate pairs to exclude (optional, defaults to empty array)
 * @returns {{coordinates: Array<[number, number]>, rows: number[], cols: number[]}}
 */
export function generateUniqueRandomCoordinates(count, minX, maxX, minY, maxY, notValidCordinate = []) {

    if ([count, minX, maxX, minY, maxY].some(v => typeof v !== 'number')) {
        throw new Error('All parameters must be numbers.');
    }

    // Convert notValidCordinate array to Set for faster lookup
    const invalidCoords = new Set(notValidCordinate.map(coord => `${coord[0]},${coord[1]}`));

    const totalPossible = (maxX - minX + 1) * (maxY - minY + 1) - invalidCoords.size;
    if (totalPossible < count) {
        throw new Error('Area too small for the requested count of unique coordinates after excluding invalid coordinates.');
    }

    const coordinates = new Set();
    while (coordinates.size < count) {
        const x = Math.floor(Math.random() * (maxX - minX + 1)) + minX;
        const y = Math.floor(Math.random() * (maxY - minY + 1)) + minY;
        const coordString = `${x},${y}`;

        // Only add if it's not in the invalid coordinates set and not already selected
        if (!invalidCoords.has(coordString) && !coordinates.has(coordString)) {
            coordinates.add(coordString);
        }
    }
    const coordsArr = Array.from(coordinates, str => str.split(',').map(Number));
    const rows = coordsArr.map(coord => coord[1]);
    const cols = coordsArr.map(coord => coord[0]);

    return { coordinates: coordsArr, rows, cols };
}
