// Written by .github/scripts/bundle-steami-libraries.py: do not edit.
// Libraries that are not in the bundled firmware, sent to the board when a program
// imports them (SteamiLibraries.js). Their files are in assets/lib/<name>/.
const STEAMI_LIBRARIES_VERSION = "v0.89.0";
const STEAMI_LIBRARIES = [
    {
        "name": "jacdac",
        "files": [
            {
                "name": "jacdac.mpy",
                "size": 6190,
                "sha256": "8a937fa84542c1eddea564f786f7123d738d1335b694c1d84662e040eefb2859"
            },
            {
                "name": "jacdac_accelerometer.mpy",
                "size": 1370,
                "sha256": "b33500c53107a3fc6e51fa4d918c8e9eb2b4a0fe88e6c266cbb4a0f22e003f7c"
            },
            {
                "name": "jacdac_choose.mpy",
                "size": 1125,
                "sha256": "cb0afe05fd628ed405f0f566741b69156b69c6cec724127dca46acb9f85e573c"
            },
            {
                "name": "jacdac_devices.mpy",
                "size": 877,
                "sha256": "647aad00f8254514cb28062efe6a028949296d2705b22b4e5004e6671ec79a0e"
            },
            {
                "name": "jacdac_envsensor.mpy",
                "size": 562,
                "sha256": "0e41bdc4ef69b2ca318c66affeb5d50b6d838037d5784cf7bc54b57a7810fa10"
            },
            {
                "name": "jacdac_haptic.mpy",
                "size": 476,
                "sha256": "f86797424a1180b54721516ea1618fef3f72992b6150555462422dc0d50355a0"
            },
            {
                "name": "jacdac_keycapbutton.mpy",
                "size": 1001,
                "sha256": "7222d0f2e3b9567d5344efca1020c0d7e00244f4fa8ff3b59c9b0d20fd145aa5"
            },
            {
                "name": "jacdac_lightsensor.mpy",
                "size": 361,
                "sha256": "bf78968c2016c5ed808381c66e0f8879d56a9694191a96d2245c79db34573eea"
            },
            {
                "name": "jacdac_linesensor.mpy",
                "size": 767,
                "sha256": "6fef6a6726316b9f81826e026a51688059b10a805d9131523748b0ae34b6fb7e"
            },
            {
                "name": "jacdac_magnetsensor.mpy",
                "size": 782,
                "sha256": "226c50c21961ba237f148a21723304a66364fa55df6da772fd54966453e36547"
            },
            {
                "name": "jacdac_moisturesensor.mpy",
                "size": 400,
                "sha256": "14d90a8b4ce680da7aad4eb73b388bd92508efd01d97599a9b2b58e6e3190581"
            },
            {
                "name": "jacdac_native.mpy",
                "size": 1447,
                "sha256": "4f7acc6f79df63ded64afb5de4ded4849c1e0946ccc53471aa54e0bd262790e3"
            },
            {
                "name": "jacdac_powermodule.mpy",
                "size": 868,
                "sha256": "e53f45403efd2bed122bcaacf1baabe01776c1fe97fa4beb041c7bdee994b7df"
            },
            {
                "name": "jacdac_relay.mpy",
                "size": 430,
                "sha256": "ea83af20b6a458080108de637617c2dce15df706e560e48fa7ea9aa32a47c2a5"
            },
            {
                "name": "jacdac_rgbring.mpy",
                "size": 1506,
                "sha256": "0d82270005128ff4e5df6ec099a3491ae15fc613730a221b6be5eb41bd7d95a8"
            },
            {
                "name": "jacdac_rgbstrip.mpy",
                "size": 802,
                "sha256": "a3e7c2a10e96377cfc7cead7460e873a70179923165ba5f38fcfdd4153946ad1"
            },
            {
                "name": "jacdac_rotarybutton.mpy",
                "size": 484,
                "sha256": "4de57467d1f1c36fbc184ba299436fcd5daed12080b8166f89158ef2e48de360"
            },
            {
                "name": "jacdac_sensor.mpy",
                "size": 458,
                "sha256": "44594baae33bb39078416b27b7782d11d9832f8cd8d6a9cc68454ac60cc1dd1a"
            },
            {
                "name": "jacdac_servo.mpy",
                "size": 847,
                "sha256": "db269969998c8e3413e09a582a2cac6ff20f3af445eed95d487c66310da02905"
            },
            {
                "name": "jacdac_slider.mpy",
                "size": 423,
                "sha256": "b3896e7771a4baff1d054dfcb6fff6f1a3849972d6b5fc2eee3186fe5422591f"
            },
            {
                "name": "jacdac_solarsensor.mpy",
                "size": 308,
                "sha256": "8197a7e718beea94f1598c5ddea5decf3672b15a6925f4ef1bc313e3b4d5872d"
            },
            {
                "name": "jacdac_sonarsensor.mpy",
                "size": 308,
                "sha256": "1364bb37a0864fcadb835c2764db5923f12c25f348fdba47f98c3bf13340420d"
            },
            {
                "name": "jacdac_ultrasonicsensor.mpy",
                "size": 434,
                "sha256": "5edf192bd0f2f033330c2824aa33da9fd0f064c83fd2c99e345e44a1632ed73c"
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
