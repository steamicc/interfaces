// Prototype (steamicc/interfaces#143): the value of a slider of the simulator
const $builtinmodule = () => ({
	slider: new Sk.builtin.func((id, fallback) => {
		const name = Sk.ffi.remapToJs(id);
		return document.getElementById(name) ? new Sk.builtin.float_(Number(Simulator.getSliderValue(name))) : fallback;
	})
});
