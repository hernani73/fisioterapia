package com.fisioterapia.cliente;

import com.fisioterapia.cliente.view.MainFrame;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import javax.swing.UIManager;
import java.awt.EventQueue;

@SpringBootApplication
public class ClienteApplication {

    public static void main(String[] args) {
        // Desativa via código o modo invisível para interfaces Desktop
        System.setProperty("java.awt.headless", "false");

        ConfigurableApplicationContext context = new SpringApplicationBuilder(ClienteApplication.class)
                .headless(false)
                .run(args);

        // Abre a janela principal de forma segura
        EventQueue.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
            } catch (Exception e) {
                e.printStackTrace();
            }
            
            MainFrame mainFrame = context.getBean(MainFrame.class);
            mainFrame.setVisible(true);
            mainFrame.toFront();
        });
    }
}
