// WEATHER BOARD program — for the micro:bit V2 on the DFRobot Environment Science board.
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
// LED screen: to save battery the lights stay off. Press button A any time:
// tick = the sensors are giving readings and it is broadcasting, cross = no readings.

// Must match classroom.ts
const GROUP = 73
const MAGIC = 0x57          // "W": marks our packets
const HOPS = 4              // how many times classroom micro:bits may repeat a reading

let seq = 0
let sensorsOk = false

radio.setGroup(GROUP)
radio.setTransmitPower(7)   // strongest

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
//   9-10 UV index x100, 11-12 light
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
    let light = (d[2] << 8) | d[3]

    let t10 = Math.round(parseFloat(temp) * 10)
    let h10 = Math.round(parseFloat(hum) * 10)
    sensorsOk = !(t10 == 0 && h10 == 0 && pressurePa == 0)

    seq = (seq + 1) % 256
    let b = pins.createBuffer(13)
    b[0] = MAGIC
    b[1] = seq
    b[2] = HOPS
    b.setNumber(NumberFormat.Int16LE, 3, t10)
    b.setNumber(NumberFormat.UInt16LE, 5, h10)
    b.setNumber(NumberFormat.UInt16LE, 7, Math.idiv(pressurePa, 10))
    b.setNumber(NumberFormat.UInt16LE, 9, Math.round(parseFloat(uv) * 100))
    b.setNumber(NumberFormat.UInt16LE, 11, light)

    // Send twice in case one copy is lost. Receivers ignore the repeat.
    radio.sendBuffer(b)
    basic.pause(150)
    radio.sendBuffer(b)
}

readAndSend()
showStatus()

basic.forever(function () {
    basic.pause(10000)
    readAndSend()
})
