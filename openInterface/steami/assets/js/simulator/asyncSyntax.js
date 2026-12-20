/**
 * Skulpt, the Python of the simulator, does not know async and await. This rewrites them as plain Python before a
 * program runs: the program shown in the editor, and the one sent to the board, do not change.
 *
 *     async def f(x):             ->  @_sim_async
 *                                     def f(x):
 *     await g(x).h                ->  _sim_await(g(x).h)
 *     async with e as v:          ->  with _sim_with(e) as v:
 *     async for v in e:           ->  for v in _sim_for(e):
 *
 * The four functions are in simulator/src/steami/asyncio.py. The lines keep their numbers, for the error messages and
 * the step by step mode: the decorator takes the place of the blank line or of the comment before the function. When
 * there is none, it takes a line of its own and the next lines move by one.
 */
const SteamiAsyncSyntax = {

    NAMES: { def: '_sim_async', await: '_sim_await', with: '_sim_with', for: '_sim_for' },

    _TOKEN: new RegExp([
        /(?<space>[ \t\f]+|\\\r?\n)/,
        /(?<newline>\r?\n)/,
        /(?<comment>#[^\r\n]*)/,
        /(?<string>[a-zA-Z]{0,2}(?:"""(?:\\[\s\S]|[^\\])*?"""|'''(?:\\[\s\S]|[^\\])*?'''|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'))/,
        /(?<number>(?:\d[\w.]*|\.\d\w*))/,
        /(?<name>[\p{L}_][\p{L}\p{N}_]*)/,
        /(?<other>[\s\S])/,
    ].map((part) => part.source).join('|'), 'uy'),

    _tokenize: function (code) {
        const tokens = [];
        this._TOKEN.lastIndex = 0;
        for (let match; this._TOKEN.lastIndex < code.length && (match = this._TOKEN.exec(code));) {
            const type = Object.keys(match.groups).find((name) => match.groups[name] !== undefined);
            tokens.push({ type, text: match[0] });
        }
        return tokens;
    },

    /**
     * @param {string} code
     * @returns {string} the same program without async nor await
     */
    rewrite: function (code) {
        if (!/\b(async|await)\b/.test(code)) return code;
        const tokens = this._tokenize(code);
        let pos = 0;
        const peek = (offset = 0) => {
            // The next token that is not a space (nor a line break or a comment inside brackets)
            let index = pos;
            for (; index < tokens.length; index++) {
                if (tokens[index].type === 'space' || (depth > 0 && /newline|comment/.test(tokens[index].type))) continue;
                if (offset-- === 0) return tokens[index];
            }
            return { type: 'end', text: '' };
        };
        let depth = 0;

        // Copy the spaces before the next token
        const spaces = () => {
            let text = '';
            while (pos < tokens.length && (tokens[pos].type === 'space' || (depth > 0 && /newline|comment/.test(tokens[pos].type)))) {
                text += tokens[pos++].text;
            }
            return text;
        };
        const isOpen = (token) => token.type === 'other' && '([{'.includes(token.text);
        const isClose = (token) => token.type === 'other' && ')]}'.includes(token.text);

        // A bracket and its content
        const group = () => {
            let text = tokens[pos++].text;
            depth++;
            while (pos < tokens.length && !isClose(tokens[pos])) text += item();
            depth--;
            if (pos < tokens.length) text += tokens[pos++].text;
            return text;
        };

        // The operand of await: a name, a call, an attribute, an index...
        const primary = () => {
            let text = peek().text === 'await' ? item() : isOpen(peek()) ? group() : tokens[pos++]?.text ?? '';
            while (pos < tokens.length) {
                if (peek().text === '.') {
                    text += spaces() + tokens[pos++].text + spaces() + tokens[pos++].text;
                } else if (peek().text === '(' || peek().text === '[') {
                    text += spaces() + group();
                } else {
                    break;
                }
            }
            return text;
        };

        // What is before one of the given tokens, at the same level of brackets
        const until = (...ends) => {
            let text = '';
            while (pos < tokens.length && tokens[pos].type !== 'newline' && !isClose(tokens[pos]) && !ends.includes(tokens[pos].text)) {
                text += item();
            }
            const trimmed = text.trimEnd();
            return [trimmed, text.slice(trimmed.length)];
        };

        const item = () => {
            const token = tokens[pos];
            if (isOpen(token)) return group();
            if (token.type === 'name' && token.text === 'await') {
                pos++;
                spaces();
                return `${this.NAMES.await}(${primary()})`;
            }
            if (token.type === 'name' && token.text === 'async' && peek(1).text === 'with') {
                pos++;
                spaces();
                let text = tokens[pos++].text;
                for (let separator; separator !== ':' && pos < tokens.length;) {
                    text += spaces();
                    const [manager, space] = until('as', ',', ':');
                    text += `${this.NAMES.with}(${manager})${space}`;
                    text += until(',', ':').join('');
                    if (pos >= tokens.length || tokens[pos].type === 'newline') break;
                    separator = tokens[pos++].text;
                    text += separator;
                }
                return text;
            }
            if (token.type === 'name' && token.text === 'async' && peek(1).text === 'for') {
                pos++;
                spaces();
                let text = until('in').join('');
                text += (tokens[pos++]?.text ?? '') + spaces();
                const [iterable, space] = until(':', 'if', 'for', 'async');
                return `${text}${this.NAMES.for}(${iterable})${space}`;
            }
            pos++;
            return token.text;
        };

        const lines = []; // {text, free}: free when nothing is on the line but a comment
        const eol = code.includes('\r\n') ? '\r\n' : '\n';
        while (pos < tokens.length) {
            let text = spaces();
            const free = pos >= tokens.length || /newline|comment/.test(tokens[pos].type);
            if (tokens[pos]?.text === 'async' && peek(1).text === 'def') {
                const decorator = `${text}@${this.NAMES.def}`;
                pos++;
                spaces();
                const previous = lines.at(-1);
                if (previous?.free) {
                    previous.text = decorator;
                    previous.free = false;
                } else {
                    lines.push({ text: decorator, free: false });
                }
            }
            while (pos < tokens.length && tokens[pos].type !== 'newline') text += item();
            const last = pos >= tokens.length;
            pos++;
            lines.push({ text, free });
            if (!last && pos >= tokens.length) lines.push({ text: '', free: true });
        }
        return lines.map((line) => line.text).join(eol);
    },
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SteamiAsyncSyntax };
}
