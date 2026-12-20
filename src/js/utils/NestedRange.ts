import z from "zod";
import range from "./Range.js";

export const NestedRangeArrayArgSchema = z.union([
    z.tuple([z.number()]),
    z.tuple([z.number(), z.number()]),
    z.tuple([z.number(), z.number(), z.number()]),
]);

type NestedRangeArrayArg = z.infer<typeof NestedRangeArrayArgSchema>;

const NestedRangeArgSchema = z.union([
    z.number(),
    NestedRangeArrayArgSchema,
]);

export type NestedRangeArg = z.infer<typeof NestedRangeArgSchema>;

export const NestedRangeArgsSchema = z.array(NestedRangeArgSchema);

function* nestedRange(...args: NestedRangeArg[]): Generator<number[]> {
    args = NestedRangeArgsSchema.parse(args);

    if (args.length === 0) {
        yield [];
        return;
    }

    const [a, b, step] = [args.pop()].flat() as NestedRangeArrayArg;

    for (const i of range(a, b, step)) {
        for (const others of nestedRange(...args)) {
            others.push(i);
            yield others;
        }
    }
}

export default nestedRange;