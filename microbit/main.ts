// WEATHER BOARD program — for the micro:bit (V1, V1.5 or V2) on the DFRobot Environment Science board.
// It reads the board's sensors directly (no DFRobot extension needed) and broadcasts
// the readings by micro:bit radio every 10 seconds. Every classroom micro:bit
// (classroom.ts) that hears it passes the readings to its MAXHUB and repeats them,
// so the signal hops down the corridor.
//
// Setup in MakeCode (makecode.microbit.org):
//   1. New project -> switch to JavaScript -> paste this whole file.
//   2. Do NOT add the bluetooth extension. (Radio is built in.)
//   3. Download to the micro:bit V2 that sits on the weather board.
//
// Checking it from a distance:
//   - Each time it broadcasts (every 10 s) the whole LED screen flashes once.
//     Flash = running and broadcasting with good sensor readings.
//     A cross that flashes instead = running, but the sensors give no readings.
//     Nothing for over 10 s = no power, or the program has stopped.
//   - The Weather Station app on any classroom panel also shows the weather
//     board's status under "Last reading" (sensors, signal, how long it has been on).
// Button A still works: tick = sensors OK, cross = no readings.

// Must match classroom.ts
const GROUP = 73
const MAGIC = 0x57          // "W": marks our packets
const HOPS = 4              // how many times classroom micro:bits may repeat a reading
const FLASH = true          // flash the LEDs on every broadcast (set false to save a little battery)

let seq = 0
let sensorsOk = false
let failures = 0

radio.setGroup(GROUP)
radio.setTransmitPower(7)   // strongest
led.setBrightness(255)      // brightest, so the flash shows from a distance

function showStatus() {
    if (sensorsOk) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.No)
    }
    basic.pause(3000)
    basic.clearScreen()
}

input.onButtonPressed(Button.A, function () {
    showStatus()
})

// Same sensor protocol the DFRobot extension uses: write 8 to address 0x10,
// then read 22 bytes. Values are built the same way the extension builds them,
// then packed into a small radio packet:
//   0 magic, 1 sequence number, 2 hops left,
//   3-4 temperature x10 (signed), 5-6 humidity x10, 7-8 pressure in 0.1 hPa,
//   9-10 UV index x100, 11-12 light,
//   13 status (1 = sensors OK), 14-15 minutes since it was switched on, 16 starting hops
function readAndSend() {
    pins.i2cWriteNumber(0x10, 8, NumberFormat.Int8LE)
    let d = pins.i2cReadBuffer(0x10, 22)
    basic.pause(50)

    let temp = ""
    if (d[8] == 1) {
        temp = d[9] + "." + d[10]
    } else {
        temp = "-" + d[9] + "." + (255 - d[10])
    }
    let hum = d[11] + "." + d[12]
    let pressurePa = (d[13] << 16) | (d[14] << 8) | d[15]
    let uv = ""
    if (d[1] < 10) {
        uv = d[0] + ".0" + d[1]
    } else {
        uv = d[0] + "." + d[1]
    }
    let lightVal = (d[2] << 8) | d[3]

    let t10 = Math.round(parseFloat(temp) * 10)
    let h10 = Math.round(parseFloat(hum) * 10)
    // Real air pressure is always about 100000 Pa. Zero (or nonsense) means
    // the sensor board didn't answer, even if the temperature looks like a number.
    sensorsOk = pressurePa > 30000 && pressurePa < 120000
    if (sensorsOk) {
        failures = 0
    } else {
        failures += 1
        // Still failing after about a minute: restart the micro:bit, which
        // often clears a stuck sensor connection.
        if (failures >= 6) control.reset()
    }

    seq = (seq + 1) % 256
    let b = pins.createBuffer(17)
    b[0] = MAGIC
    b[1] = seq
    b[2] = HOPS
    b.setNumber(NumberFormat.Int16LE, 3, t10)
    b.setNumber(NumberFormat.UInt16LE, 5, h10)
    b.setNumber(NumberFormat.UInt16LE, 7, Math.idiv(pressurePa, 10))
    b.setNumber(NumberFormat.UInt16LE, 9, Math.round(parseFloat(uv) * 100))
    b.setNumber(NumberFormat.UInt16LE, 11, lightVal)
    b[13] = sensorsOk ? 1 : 0
    b.setNumber(NumberFormat.UInt16LE, 14, Math.min(65535, Math.idiv(input.runningTime(), 60000)))
    b[16] = HOPS

    // Send twice in case one copy is lost. Receivers ignore the repeat.
    radio.sendBuffer(b)
    basic.pause(150)
    radio.sendBuffer(b)
    flash()
}

// One quick flash: full screen when all is well, a cross when the sensors fail.
function flash() {
    if (!FLASH) return
    if (sensorsOk) {
        basic.showLeds(`
            # # # # #
            # # # # #
            # # # # #
            # # # # #
            # # # # #
            `, 0)
    } else {
        basic.showIcon(IconNames.No, 0)
    }
    basic.pause(200)
    basic.clearScreen()
}

readAndSend()
showStatus()

basic.forever(function () {
    basic.pause(10000)
    readAndSend()
})
