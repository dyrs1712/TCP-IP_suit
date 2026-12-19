import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public class EcoLocal {
    static final InetAddress LOCAL = InetAddress.getLoopbackAddress();

    static byte[] ecoUDP(byte[] datos) throws IOException {
        try (DatagramSocket servidor = new DatagramSocket(0, LOCAL);
             DatagramSocket cliente = new DatagramSocket(0, LOCAL)) {
            servidor.setSoTimeout(3000);
            cliente.setSoTimeout(3000);
            cliente.send(new DatagramPacket(datos, datos.length,
                    LOCAL, servidor.getLocalPort()));

            DatagramPacket recibido = new DatagramPacket(new byte[512], 512);
            servidor.receive(recibido);
            servidor.send(new DatagramPacket(recibido.getData(),
                    recibido.getOffset(), recibido.getLength(),
                    recibido.getSocketAddress()));

            DatagramPacket eco = new DatagramPacket(new byte[512], 512);
            cliente.receive(eco);
            return Arrays.copyOfRange(eco.getData(), eco.getOffset(),
                    eco.getOffset() + eco.getLength());
        }
    }

    static byte[] ecoTCP(byte[] datos) throws IOException {
        try (ServerSocket escucha = new ServerSocket(0, 1, LOCAL);
             Socket cliente = new Socket()) {
            escucha.setSoTimeout(3000);
            cliente.connect(escucha.getLocalSocketAddress(), 3000);
            cliente.setSoTimeout(3000);
            try (Socket servidor = escucha.accept()) {
                servidor.setSoTimeout(3000);
                cliente.getOutputStream().write(datos);
                cliente.shutdownOutput();

                InputStream entrada = servidor.getInputStream();
                OutputStream salida = servidor.getOutputStream();
                byte[] tramo = new byte[2];
                int leidos;
                while ((leidos = entrada.read(tramo)) != -1) {
                    salida.write(tramo, 0, leidos);
                }
                servidor.shutdownOutput();
                return cliente.getInputStream().readAllBytes();
            }
        }
    }

    public static void main(String[] args) throws IOException {
        byte[] datos = "Perú".getBytes(StandardCharsets.UTF_8);
        byte[] udp = ecoUDP(datos);
        byte[] tcp = ecoTCP(datos);
        if (!Arrays.equals(datos, udp) || !Arrays.equals(datos, tcp)) {
            throw new IOException("El eco recibido difiere del original");
        }
        System.out.println("UDP " + udp.length + " bytes");
        System.out.println("TCP " + tcp.length + " bytes");
        System.out.println(new String(tcp, StandardCharsets.UTF_8));
    }
}
