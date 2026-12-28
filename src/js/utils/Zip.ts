function* zip<T extends number | boolean>(...args: Array<Array<T> | Generator<T>>): IterableIterator<T[]> {
    if (!args) return;

    const iterables = args.map( it => it[Symbol.iterator]());
    while (true) {
        const row = iterables.map( it => it.next() );
        if (row.some( entry => entry.done )) return;


        yield row.map( entry => entry.value );
    }
}

// Number
const add = (a: number, b: number): number => a+b;
const multiply = (a: number, b: number): number => a*b;
const floorDiv = (a: number, b: number): number => Math.floor(a/b);
const mod = (a: number, b: number): number => ( ( a % b ) + b ) % b;
const bitwiseAnd = (a: number, b: number): number => a&b;
const bitwiseOr = (a: number, b: number): number => a|b;
const max = (a: number, b: number): number => Math.max(a,b);
const min = (a: number, b: number): number => Math.min(a,b);

// Number to Boolean
const equal = (a: number, b: number): boolean => a === b;
const lt = (a: number, b: number): boolean => a < b;
const gt = (a: number, b: number): boolean => a > b;
const lteq = (a: number, b: number): boolean => a <= b;
const gteq = (a: number, b: number): boolean => a >= b;

// Boolean
const and = (a: boolean, b: boolean): boolean => a && b;
const or = (a: boolean, b: boolean): boolean => a || b;

function* zipOp<T extends number | boolean>(op: (a: T, b: T) => T, ...args: Array<Array<T> | Generator<T>>): Generator<T> {
    for (const zipped of zip<T>(...args)) {
        yield zipped.reduce(op);
    }
}

function* zipCompare(op: (a: number, b: number) => boolean, a: Array<number> | Generator<number>, b: Array<number> | Generator<number>): Generator<boolean> {
    for (const zipped of zip<number>(a,b)) {
        const [x,y] = zipped;
        yield op(x!,y!);
    }
}

const zipNumber = zipOp<number>;
const zipBoolean = zipOp<boolean>;


class Zip {
    static zip = zip;
    static number = zipNumber;
    static compare = zipCompare;
    static boolean = zipBoolean;
    static ops = {
        add,
        multiply,
        floorDiv,
        mod,
        bitwiseAnd,
        bitwiseOr,
        max,
        min,
        equal,
        lt,
        gt,
        lteq,
        gteq,
        and,
        or
    }
}


export default Zip;