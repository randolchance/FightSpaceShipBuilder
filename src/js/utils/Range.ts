function* range(a: number, b?: number, step=1) {
    let min: number, max: number;
    if (b !== undefined) {
        min = a;
        max = b;
    } else {
        min = 0;
        max = a;
    }

    if ((min > max && step > 0) || (min < max && step < 0))
        throw new RangeError(`Range will never terminate, step of ${step} will leave bound (${min},${max})`);

    for (; min < max; min += step) {
        yield min;
    }
}

export default range;