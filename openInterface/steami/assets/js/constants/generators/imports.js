//steami
// Library of the board, in its firmware: one class per function, which finds the chip of the board (V1a, V1b or V1c)
const IMPORT_STEAMI = (name) => "from steami import " + name;
//robot libraries
const IMPORT_STM32_DONUTBOT  = "from stm32_donutbot import *";