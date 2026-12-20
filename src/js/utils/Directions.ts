export const directions = {
    left: [ -1, 0, 0 ],     // left (-x)
    right: [ 1, 0, 0 ],     // right (+x)
    down: [ 0, -1, 0 ],     // down (-y)
    up: [ 0, 1, 0 ],        // up (+y)
    back: [ 0, 0, -1 ],     // back (-z)
    front: [ 0, 0, 1 ],     // front (+z)
}

export const directionsList = Object.values(directions);