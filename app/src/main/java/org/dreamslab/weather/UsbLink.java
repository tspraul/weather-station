package org.dreamslab.weather;

import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;

import java.nio.charset.StandardCharsets;

/**
 * Reads lines from a micro:bit plugged into the panel's USB port. The micro:bit
 * shows up as a USB serial port (CDC ACM); this talks to it directly with
 * Android's USB host API, so no extra libraries are needed.
 */
final class UsbLink {
    /** micro:bit (DAPLink) USB vendor id. */
    static final int MICROBIT_VENDOR = 0x0D28;

    interface Listener {
        /** Called on the reading thread for every complete line. */
        void onLine(String line);
    }

    private UsbDeviceConnection conn;
    private UsbInterface control, data;
    private UsbEndpoint in;
    private volatile boolean running;
    private Thread thread;
    private UsbDevice device;

    static UsbDevice find(UsbManager m) {
        if (m == null) return null;
        try {
            for (UsbDevice d : m.getDeviceList().values()) {
                if (d.getVendorId() == MICROBIT_VENDOR) return d;
            }
        } catch (Exception ignored) { }
        return null;
    }

    UsbDevice device() { return device; }

    boolean isOpen() { return running; }

    /** Opens the serial port at 115200 baud and starts reading. */
    boolean open(UsbManager m, UsbDevice d, final Listener listener) {
        close();
        // Find the CDC "communications" and "data" interfaces.
        for (int i = 0; i < d.getInterfaceCount(); i++) {
            UsbInterface f = d.getInterface(i);
            if (f.getInterfaceClass() == UsbConstants.USB_CLASS_COMM && control == null) control = f;
            if (f.getInterfaceClass() == UsbConstants.USB_CLASS_CDC_DATA && data == null) data = f;
        }
        if (data == null) { control = null; return false; }
        for (int i = 0; i < data.getEndpointCount(); i++) {
            UsbEndpoint e = data.getEndpoint(i);
            if (e.getType() == UsbConstants.USB_ENDPOINT_XFER_BULK && e.getDirection() == UsbConstants.USB_DIR_IN) in = e;
        }
        if (in == null) { control = null; data = null; return false; }

        conn = m.openDevice(d);
        if (conn == null) { close(); return false; }
        if (control != null) conn.claimInterface(control, true);
        if (!conn.claimInterface(data, true)) { close(); return false; }

        if (control != null) {
            int ifc = control.getId();
            // SET_LINE_CODING: 115200 baud, 1 stop bit, no parity, 8 data bits
            byte[] coding = { (byte) 0x00, (byte) 0xC2, (byte) 0x01, (byte) 0x00, 0, 0, 8 };
            conn.controlTransfer(0x21, 0x20, 0, ifc, coding, coding.length, 1000);
            // SET_CONTROL_LINE_STATE: DTR + RTS on
            conn.controlTransfer(0x21, 0x22, 0x03, ifc, null, 0, 1000);
        }

        device = d;
        running = true;
        final UsbDeviceConnection c = conn;
        final UsbEndpoint ep = in;
        thread = new Thread(new Runnable() {
            @Override public void run() {
                byte[] buf = new byte[Math.max(64, ep.getMaxPacketSize())];
                StringBuilder line = new StringBuilder();
                while (running) {
                    int n;
                    long t0 = System.currentTimeMillis();
                    try {
                        n = c.bulkTransfer(ep, buf, buf.length, 1000);
                    } catch (Exception e) {
                        break;
                    }
                    if (n <= 0) {
                        // A timeout just means nothing was sent. An instant failure
                        // usually means it was unplugged: wait instead of spinning.
                        if (System.currentTimeMillis() - t0 < 50) {
                            try { Thread.sleep(250); } catch (InterruptedException e) { break; }
                        }
                        continue;
                    }
                    String s = new String(buf, 0, n, StandardCharsets.US_ASCII);
                    for (int i = 0; i < s.length(); i++) {
                        char ch = s.charAt(i);
                        if (ch == '\n' || ch == '\r') {
                            if (line.length() > 0) {
                                try { listener.onLine(line.toString()); } catch (Exception ignored) { }
                                line.setLength(0);
                            }
                        } else if (line.length() < 300) {
                            line.append(ch);
                        } else {
                            line.setLength(0);
                        }
                    }
                }
            }
        }, "microbit-usb");
        thread.setDaemon(true);
        thread.start();
        return true;
    }

    void close() {
        running = false;
        if (thread != null) {
            try { thread.join(1500); } catch (InterruptedException ignored) { }
            thread = null;
        }
        if (conn != null) {
            try { if (data != null) conn.releaseInterface(data); } catch (Exception ignored) { }
            try { if (control != null) conn.releaseInterface(control); } catch (Exception ignored) { }
            try { conn.close(); } catch (Exception ignored) { }
            conn = null;
        }
        control = null;
        data = null;
        in = null;
        device = null;
    }
}
