// Written by .github/scripts/bundle-steami-libraries.py: do not edit.
// Libraries that are not in the bundled firmware, sent to the board when a program
// imports them (SteamiLibraries.js). Their files are in assets/lib/<name>/.
const STEAMI_LIBRARIES_VERSION = "v0.75.10";
const STEAMI_LIBRARIES = [
    {
        "name": "jacdac",
        "files": [
            {
                "name": "jacdac.mpy",
                "size": 6050,
                "sha256": "b5ca96a79520c5a95f862ef33520fab9adb2eebf78f752811be18507c9e6afca"
            },
            {
                "name": "jacdac_choose.mpy",
                "size": 1176,
                "sha256": "125dfa620b9b7e24a3f6160833705f3cd2021a3eea7806c184747d016756dd99"
            },
            {
                "name": "jacdac_devices.mpy",
                "size": 722,
                "sha256": "83d197769843a1946dcee6aa66924eafe955df0451802eb831ce1e3fe2b976a3"
            },
            {
                "name": "jacdac_keycapbutton.mpy",
                "size": 986,
                "sha256": "463f58fe932eb8506e57d1dae8180e245f51b76ae78a69fa06af12339552536f"
            },
            {
                "name": "jacdac_lightsensor.mpy",
                "size": 372,
                "sha256": "71d73176dcafafd1083d1c0fb44e35c36a2bd2d2323f0e221b878e05f56282ab"
            },
            {
                "name": "jacdac_magnetsensor.mpy",
                "size": 788,
                "sha256": "e60ca954c5e62227d083273340a0b8154f76f14ed8ea73ea7d8305f40a335721"
            },
            {
                "name": "jacdac_native.mpy",
                "size": 839,
                "sha256": "b20b304004c00798b85b6e1efc69a5fa8d65ce60f4930ea3e2144c812c96c648"
            },
            {
                "name": "jacdac_rgbring.mpy",
                "size": 1517,
                "sha256": "5f01e9990371613a197cb19313b936cde22ba98fba59356378ff87c00b30b736"
            },
            {
                "name": "jacdac_rotarybutton.mpy",
                "size": 495,
                "sha256": "fe19ba27d97e2e13bf5de2626ed872836f6e39dcd25de88eaa9e7598620d243e"
            },
            {
                "name": "jacdac_slider.mpy",
                "size": 434,
                "sha256": "706a0caff6f842af53674840c87d4b0735f5e901ccd2edddb2bb744a382a9eda"
            }
        ]
    }
];

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { STEAMI_LIBRARIES_VERSION, STEAMI_LIBRARIES };
}
