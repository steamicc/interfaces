// struct of MicroPython for the STeaMi browser simulator.

const $builtinmodule = function () {
    const none = Sk.builtin.none.none$;
    const types = {
        b: ["Int8", 1], B: ["Uint8", 1], h: ["Int16", 2], H: ["Uint16", 2], i: ["Int32", 4], I: ["Uint32", 4],
        l: ["Int32", 4], L: ["Uint32", 4], q: ["BigInt64", 8], Q: ["BigUint64", 8], f: ["Float32", 4], d: ["Float64", 8],
    };

    // {little, fields: [{code, offset, size}], total}
    function layout(fmt) {
        Sk.builtin.pyCheckType("fmt", "string", Sk.builtin.checkString(fmt));
        const [, order, body] = /^([@=<>!]?)(.*)$/s.exec(fmt.v);
        const aligned = order === "" || order === "@";
        const fields = [];
        let total = 0;
        for (const [, digits, code] of body.matchAll(/(\d*)(\D)/g)) {
            const count = digits === "" ? 1 : Number(digits);
            if (code === "s" || code === "x") {
                if (code === "s") fields.push({code, offset: total, size: count});
                total += count;
            } else if (types[code]) {
                const size = types[code][1];
                for (let i = 0; i < count; i++) {
                    if (aligned) total = Math.ceil(total / size) * size;
                    fields.push({code, offset: total, size});
                    total += size;
                }
            } else if (code !== " ") {
                throw new Sk.builtin.ValueError("bad typecode");
            }
        }
        return {little: order !== ">" && order !== "!", fields, total};
    }

    const bytesOf = data => Uint8Array.from(Sk.misceval.arrayFromIterable(data), byte => byte.v);

    function pack(fmt, values) {
        const {little, fields, total} = layout(fmt);
        if (values.length !== fields.length) {
            throw new Sk.builtin.ValueError("pack expects " + fields.length + " values");
        }
        const data = new Uint8Array(total);
        const view = new DataView(data.buffer);
        fields.forEach(({code, offset, size}, index) => {
            const value = values[index];
            if (code === "s") {
                const content = Sk.builtin.checkString(value) ? new TextEncoder().encode(value.v) : bytesOf(value);
                data.set(content.subarray(0, size), offset);
            } else if (code === "f" || code === "d") {
                view["set" + types[code][0]](offset, Sk.builtin.asnum$(new Sk.builtin.float_(value)), little);
            } else {
                // The value is cut to the size of the field, as on the board.
                const whole = BigInt(Sk.misceval.asIndexOrThrow(value).toString());
                for (let i = 0; i < size; i++) {
                    data[offset + (little ? i : size - 1 - i)] = Number((whole >> BigInt(8 * i)) & 255n);
                }
            }
        });
        return data;
    }

    function unpack(fmt, data, start) {
        const {little, fields, total} = layout(fmt);
        const bytes = bytesOf(data);
        const from = start < 0 ? start + bytes.length : start;
        if (from < 0 || from + total > bytes.length) throw new Sk.builtin.ValueError("buffer too small");
        const view = new DataView(bytes.buffer);
        return new Sk.builtin.tuple(fields.map(({code, offset, size}) => {
            if (code === "s") return new Sk.builtin.bytes(bytes.slice(from + offset, from + offset + size));
            const value = view["get" + types[code][0]](from + offset, little);
            if (code === "f" || code === "d") return new Sk.builtin.float_(value);
            return new Sk.builtin.int_(typeof value === "bigint" ? value.toString() : value);
        }));
    }

    const unpackFrom = (fmt, data, offset) => unpack(fmt, data, offset === undefined ? 0 : Sk.misceval.asIndexOrThrow(offset));
    unpackFrom.co_varnames = ["fmt", "data", "offset"];
    unpackFrom.$defaults = [new Sk.builtin.int_(0)];

    return {
        calcsize: new Sk.builtin.func(fmt => new Sk.builtin.int_(layout(fmt).total)),
        pack: new Sk.builtin.func((fmt, ...values) => new Sk.builtin.bytes(pack(fmt, values))),
        unpack: new Sk.builtin.func((fmt, data) => unpack(fmt, data, 0)),
        unpack_from: new Sk.builtin.func(unpackFrom),
        pack_into: new Sk.builtin.func((fmt, buffer, offset, ...values) => {
            const data = pack(fmt, values);
            const length = Sk.builtin.len(buffer).v;
            let from = Sk.misceval.asIndexOrThrow(offset);
            if (from < 0) from += length;
            if (from < 0 || from + data.length > length) throw new Sk.builtin.ValueError("buffer too small");
            data.forEach((byte, index) =>
                Sk.abstr.objectSetItem(buffer, new Sk.builtin.int_(from + index), new Sk.builtin.int_(byte)));
            return none;
        }),
    };
};
