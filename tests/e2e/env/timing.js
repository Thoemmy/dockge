// With E2E_TIMING=1, run.sh loads this into every suite: each ok/PASS/FAIL
// line gets the milliseconds since the line before, e.g. "ok   saved  [1234 ms]".
// Find the slow checks with: sort -t[ -k2 -rn tests/e2e/.work/*.log | head
const log = console.log;
let last = Date.now();
console.log = (...args) => {
    if (typeof args[0] === "string" && /^(ok|PASS|FAIL)/.test(args[0])) {
        const now = Date.now();
        args[args.length - 1] = `${args[args.length - 1]}  [${now - last} ms]`;
        last = now;
    }
    log(...args);
};
