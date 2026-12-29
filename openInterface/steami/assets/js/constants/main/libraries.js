// Written by .github/scripts/bundle-steami-libraries.py: do not edit.
// Libraries that are not in the bundled firmware, sent to the board when a program
// imports them (SteamiLibraries.js). Their files are in assets/lib/<name>/.
const STEAMI_LIBRARIES_VERSION = "v0.93.20";
const STEAMI_LIBRARIES = [
    {
        "name": "jacdac",
        "frozen": [
            "jacdac.py",
            "jacdac_choose.py",
            "jacdac_devices.py",
            "jacdac_sensor.py"
        ],
        "files": [
            {
                "name": "jacdac_accelerometer.mpy",
                "size": 1182,
                "sha256": "c20c7347b0835db6f86199842185bba53f487a4dce59781c1c39cdf01e68dfa3"
            },
            {
                "name": "jacdac_envsensor.mpy",
                "size": 524,
                "sha256": "32aee761f7163e3b078f723d4aa768cb2d633fe64418395cf761e4e35c73e3cc"
            },
            {
                "name": "jacdac_haptic.mpy",
                "size": 476,
                "sha256": "f86797424a1180b54721516ea1618fef3f72992b6150555462422dc0d50355a0"
            },
            {
                "name": "jacdac_keycapbutton.mpy",
                "size": 1027,
                "sha256": "3a148174b0ebda22d8d8f6347a2616ba622ff170f15094b8a1abeb74f4179fc0"
            },
            {
                "name": "jacdac_lightsensor.mpy",
                "size": 361,
                "sha256": "bf78968c2016c5ed808381c66e0f8879d56a9694191a96d2245c79db34573eea"
            },
            {
                "name": "jacdac_linesensor.mpy",
                "size": 774,
                "sha256": "889060ab185e13ddc93cbc94bcf40e818509f7f79a7d9274e9bff5344c3f8518"
            },
            {
                "name": "jacdac_magnetsensor.mpy",
                "size": 800,
                "sha256": "fb9250183c9bbd86dcb08c78d4d7cfadba6814617ce9d2288b89f2bcf00c6c5b"
            },
            {
                "name": "jacdac_moisturesensor.mpy",
                "size": 375,
                "sha256": "8623d15ee9aa3aace7ac5e9eddb475b2d0812761e5d3b5cb87d077b7ec748708"
            },
            {
                "name": "jacdac_phsensor.mpy",
                "size": 349,
                "sha256": "d7d162bd700af13a6a0397b623b698e5f6e874cc9703d8b44b7fe325e811cb59"
            },
            {
                "name": "jacdac_powermodule.mpy",
                "size": 974,
                "sha256": "a7317587260a39495f5edbc13544fc6fd70ac5e8c251cc4555e4816570c540ea"
            },
            {
                "name": "jacdac_relay.mpy",
                "size": 430,
                "sha256": "ea83af20b6a458080108de637617c2dce15df706e560e48fa7ea9aa32a47c2a5"
            },
            {
                "name": "jacdac_rgbring.mpy",
                "size": 1533,
                "sha256": "93addf1e529bc2b1952a12be1a19dc1ff0db43096c537b54be2030ec2b625eac"
            },
            {
                "name": "jacdac_rgbstrip.mpy",
                "size": 805,
                "sha256": "35c69e36907d23cb8dc088749d5ededdd1562bb790d0f80594295d6ba5763521"
            },
            {
                "name": "jacdac_rotarybutton.mpy",
                "size": 467,
                "sha256": "1260438ee348e28231c3ac41512005d330338ab52673b038992ebd82e918cd0b"
            },
            {
                "name": "jacdac_servo.mpy",
                "size": 1129,
                "sha256": "a3cf24d6d73b20607854cbff48fb80a6ad832dc6f8961ce635f08136c190585a"
            },
            {
                "name": "jacdac_slider.mpy",
                "size": 423,
                "sha256": "b3896e7771a4baff1d054dfcb6fff6f1a3849972d6b5fc2eee3186fe5422591f"
            },
            {
                "name": "jacdac_solarsensor.mpy",
                "size": 258,
                "sha256": "6efe3b388b06add229d7ba6446804fd7929468d42345b53070705e8dd5906a8a"
            },
            {
                "name": "jacdac_sonarsensor.mpy",
                "size": 258,
                "sha256": "1e58a5b03025686d6ae6e63aaf389fd80781612255b914e07e8a5af6428ab51d"
            },
            {
                "name": "jacdac_ultrasonicsensor.mpy",
                "size": 409,
                "sha256": "9d7584b2d11df8c3a15707c46c74f90888e09465491442b4b70378482982231f"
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
                "size": 3925,
                "sha256": "0d3300e893834957675ff7c2b443ff44bb9ff1d6d1b9ef6ee7e125b343d55c1a"
            },
            {
                "name": "apds9960/device.mpy",
                "size": 10488,
                "sha256": "fa6a102af1a557181cfc40b2d6698af392c8aa5ab97995c5248dc5f914dae917"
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
