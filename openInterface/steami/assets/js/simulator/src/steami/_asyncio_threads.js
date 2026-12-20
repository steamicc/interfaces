// The threads of the simulated asyncio. Each task runs on its own suspended Skulpt call, and one only has the right to
// run: it keeps it until it waits with park(), so a task that never awaits blocks the others, as on the board.

const $builtinmodule = function () {
    const none = Sk.builtin.none.none$;
    const ready = []; // the tasks that can run, in the order of their wake up
    let running = true; // the main program
    let stopped = false;
    let generation = 0; // changed by new_event_loop(): the tasks of another generation never run again

    function acquire(born) {
        return new Promise(resolve => {
            if (born !== generation) return;
            ready.push(resolve);
            next();
        });
    }

    function next() {
        if (running || stopped || !ready.length) return;
        running = true;
        ready.shift()();
    }

    function release() {
        running = false;
        // Not now: the task that parks must be suspended first.
        setTimeout(next, 0);
    }

    // The tasks of a stopped program must not go on in the next one.
    Simulator.Mosaic.specific.stopSteamiTasks = () => {
        stopped = true;
    };

    return {
        // start(function): a new thread, that runs when the others wait.
        start: new Sk.builtin.func(body => {
            acquire(generation)
                .then(() => Sk.misceval.callsimAsync({"Sk.debug": Simulator.doStep}, body))
                .then(release, error => stopped || Simulator.handleError(error));
            return none;
        }),
        // park(slot, ms): let the others run, until wake(slot) or the end of the delay (none if negative).
        park: new Sk.builtin.func((slot, ms) => {
            const delay = Sk.ffi.remapToJs(ms);
            const born = generation;
            const waiting = new Promise(resolve => {
                slot.$wake = resolve;
                if (delay >= 0) setTimeout(resolve, delay);
            });
            release();
            return Sk.misceval.promiseToSuspension(waiting.then(() => acquire(born)).then(() => none));
        }),
        wake: new Sk.builtin.func(slot => {
            slot.$wake?.();
            return none;
        }),
        // abandon(): new_event_loop() forgets the tasks, they never run again.
        abandon: new Sk.builtin.func(() => {
            ready.length = 0;
            generation++;
            return none;
        }),
    };
};
