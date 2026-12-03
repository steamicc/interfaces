// STeaMi functional API uses explicit imports because exports are lazy.
const IMPORT_STEAMI = (name) => "from steami import " + name;
const IMPORT_DAPLINK_BRIDGE = "from daplink_bridge import DaplinkBridge";
const IMPORT_DAPLINK_FLASH = "from daplink_flash import DaplinkFlash";
// Robot libraries
const IMPORT_STM32_DONUTBOT = "from stm32_donutbot import *";
