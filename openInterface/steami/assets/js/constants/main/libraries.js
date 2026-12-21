// Written by .github/scripts/bundle-steami-libraries.py: do not edit.
// Libraries that are not in the bundled firmware, sent to the board when a program
// imports them (SteamiLibraries.js). Their files are in assets/lib/<name>/.
const STEAMI_LIBRARIES_VERSION = "v0.80.0";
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
    },
    {
        "name": "apds9960",
        "condition": "v1ab",
        "files": [
            {
                "name": "apds9960/__init__.mpy",
                "size": 109,
                "sha256": "1a5fe41fcf4aeb12fdddd81f7738b75a8eac6743de522eb201cb892c3980d590"
            },
            {
                "name": "apds9960/const.mpy",
                "size": 3857,
                "sha256": "5fc4bbc013b9f4d39e160d5b905ed0e51ab7dc61007022b94fd0edff09f8e0c7"
            },
            {
                "name": "apds9960/device.mpy",
                "size": 9670,
                "sha256": "1ef22be9538f10f2f6929fa5b7fc247de1a152ad4b6c729c25d1b2702afcdcdd"
            },
            {
                "name": "apds9960/exceptions.mpy",
                "size": 435,
                "sha256": "a2fc8136329bd46af9bf48b64821ec8c9defd88254122c817911e792706309eb"
            }
        ]
    },
    {
        "name": "wsen_hids",
        "condition": "v1ab",
        "files": [
            {
                "name": "wsen_hids/__init__.mpy",
                "size": 83,
                "sha256": "9af2710f9fc85aa34ffc3734bbc5534a80457a4e520d635285e65521ff79a288"
            },
            {
                "name": "wsen_hids/const.mpy",
                "size": 946,
                "sha256": "f17e0d20c3e0fee2a7fd29706d3cff76b49273542c225d44082054d6cb11d6dc"
            },
            {
                "name": "wsen_hids/device.mpy",
                "size": 4210,
                "sha256": "e36d60eaa97eda9654ba28dbb281378d1afaecbf9d6d98c2f3d15296b6a984ac"
            },
            {
                "name": "wsen_hids/exceptions.mpy",
                "size": 232,
                "sha256": "187244210bc68c9fff09c20d905d3aea5877b655e63ecbce712acdaf4a7e06fd"
            }
        ]
    },
    {
        "name": "wsen_pads",
        "condition": "v1ab",
        "files": [
            {
                "name": "wsen_pads/__init__.mpy",
                "size": 93,
                "sha256": "5ff75aedd865bbe7ce0a16e0cc2af4e14f994313a9e8da84d9a35a10d211e285"
            },
            {
                "name": "wsen_pads/const.mpy",
                "size": 1441,
                "sha256": "3c730d06436f2058e832be942427687413899c43acffc94929e7793a5cf3d4e6"
            },
            {
                "name": "wsen_pads/device.mpy",
                "size": 3665,
                "sha256": "7f392b50cc5e7a06e547e666bee015cbb5892efa27ea911c74b52898e5c0aaf6"
            },
            {
                "name": "wsen_pads/exceptions.mpy",
                "size": 223,
                "sha256": "5132b41dae17ee0f5e6eeedd66145015b63360e96e8353c2211e9c9706c47add"
            }
        ]
    }
];

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { STEAMI_LIBRARIES_VERSION, STEAMI_LIBRARIES };
}
