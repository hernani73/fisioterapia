package com.fisioterapia.cliente.view;

import com.fisioterapia.cliente.model.Paciente;
import com.fisioterapia.cliente.repository.PacienteRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Component
public class MainFrame extends JFrame {

    @Autowired
    private PacienteRepository repository;

    // Componentes da Aba de Cadastro
    private JTextField txtNome, txtTelefone, txtCpf, txtDataNascimento, txtEndereco;
    private JTextArea txtAnamnese, txtEvolucao;
    private JComboBox<String> cbDoencas;
    private DefaultListModel<String> listModelImagens;
    private List<String> caminhosTemporariosImagens = new ArrayList<>();
    
    // Label da profissional global para ser acessada por todos os métodos
    private JLabel lblDra;
    private JButton btnSalvar; 
    private Long idPacienteEmEdicao = null;

    // Componentes da Aba de Consulta
    private JTable tabelaPacientes;
    private DefaultTableModel tableModel;
    private JTabbedPane tabbedPane;
    private final DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public MainFrame() {
        setTitle("Sistema de Fisioterapia - Prontuário Local");
        setSize(900, 850);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLocationRelativeTo(null);
        
        tabbedPane = new JTabbedPane();
        tabbedPane.addTab("Cadastrar/Alterar Paciente", criarPainelCadastro());
        tabbedPane.addTab("Consultar Pacientes Cadastrados", criarPainelConsulta());
        tabbedPane.addChangeListener(e -> { if (tabbedPane.getSelectedIndex() == 1) atualizarTabela(); });

        add(tabbedPane, BorderLayout.CENTER);
        limparCampos();
    }

    @jakarta.annotation.PostConstruct
    public void inicializarDados() { atualizarTabela(); }

    private boolean isCpfValido(String cpf) {
        if (cpf == null) return false;
        cpf = cpf.replaceAll("[^0-9]", "");
        if (cpf.length() != 11 || cpf.matches("(\\d)\\1{10}")) return false;
        try {
            int soma = 0, peso = 10;
            for (int i = 0; i < 9; i++) soma += (cpf.charAt(i) - '0') * peso--;
            int r = 11 - (soma % 11);
            int digito1 = (r == 10 || r == 11) ? 0 : r;
            soma = 0; peso = 11;
            for (int i = 0; i < 10; i++) soma += (cpf.charAt(i) - '0') * peso--;
            r = 11 - (soma % 11);
            int digito2 = (r == 10 || r == 11) ? 0 : r;
            return (cpf.charAt(9) - '0' == digito1) && (cpf.charAt(10) - '0' == digito2);
        } catch (Exception e) { return false; }
    }
    private JPanel criarPainelCadastro() {
        JPanel painelPrincipal = new JPanel(new BorderLayout(10, 10));

        // PAINEL DE CABEÇALHO COM DESTAQUE DA PROFISSIONAL
        JPanel panelHeader = new JPanel(new GridLayout(2, 1, 2, 2));
        panelHeader.setBorder(BorderFactory.createEmptyBorder(15, 10, 5, 10));
        
        lblDra = new JLabel("Dra. Flávia Alessandra Kaneziro Godinho de Souza", JLabel.CENTER);
        lblDra.setFont(new Font("Arial", Font.BOLD, 18));
        lblDra.setForeground(new Color(46, 117, 89)); 
        
        JLabel lblTitulo = new JLabel("Fisioterapia - Ficha Clínica do Paciente", JLabel.CENTER);
        lblTitulo.setFont(new Font("Arial", Font.PLAIN, 14));
        lblTitulo.setForeground(Color.GRAY);
        
        panelHeader.add(lblDra);
        panelHeader.add(lblTitulo);
        painelPrincipal.add(panelHeader, BorderLayout.NORTH);

        JPanel panelForm = new JPanel(new GridBagLayout());
        panelForm.setBorder(BorderFactory.createEmptyBorder(5, 20, 10, 20));
        GridBagConstraints gbc = new GridBagConstraints();
        gbc.insets = new Insets(4, 4, 4, 4); gbc.fill = GridBagConstraints.HORIZONTAL;

        int r = 0;
        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Nome Completo * :"), gbc);
        txtNome = new JTextField(25); gbc.gridx = 1; panelForm.add(txtNome, gbc); r++;
        
        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Telefone:"), gbc);
        txtTelefone = new JTextField(15); gbc.gridx = 1; panelForm.add(txtTelefone, gbc); r++;
        
        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("CPF * :"), gbc);
        txtCpf = new JTextField(15); gbc.gridx = 1; panelForm.add(txtCpf, gbc); r++;
        
        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Nascimento * (DD/MM/AAAA):"), gbc);
        txtDataNascimento = new JTextField(10); gbc.gridx = 1; panelForm.add(txtDataNascimento, gbc); r++;
        
        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Endereço:"), gbc);
        txtEndereco = new JTextField(25); gbc.gridx = 1; panelForm.add(txtEndereco, gbc); r++;

        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Condição:"), gbc);
        cbDoencas = new JComboBox<>(new String[]{"Artrose", "Escoliose", "Tendinite", "Hérnia de Disco", "Bursite", "Outra"});
        gbc.gridx = 1; panelForm.add(cbDoencas, gbc); r++;

        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Anamnese:"), gbc);
        txtAnamnese = new JTextArea(6, 25); txtAnamnese.setLineWrap(true); txtAnamnese.setWrapStyleWord(true);
        gbc.gridx = 1; panelForm.add(new JScrollPane(txtAnamnese), gbc); r++;

        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Evolução:"), gbc);
        txtEvolucao = new JTextArea(3, 25); txtEvolucao.setLineWrap(true);
        gbc.gridx = 1; panelForm.add(new JScrollPane(txtEvolucao), gbc); r++;

        gbc.gridx = 0; gbc.gridy = r; panelForm.add(new JLabel("Anexos:"), gbc);
        JButton btnImg = new JButton("Selecionar Imagem no Windows..."); gbc.gridx = 1; panelForm.add(btnImg, gbc); r++;

        gbc.gridx = 1; gbc.gridy = r; listModelImagens = new DefaultListModel<>();
        JList<String> listImagens = new JList<>(listModelImagens);
        JScrollPane scrollAnexo = new JScrollPane(listImagens); scrollAnexo.setPreferredSize(new Dimension(100, 40));
        panelForm.add(scrollAnexo, gbc); painelPrincipal.add(panelForm, BorderLayout.CENTER);

        JPanel panelBotoes = new JPanel();
        btnSalvar = new JButton("Salvar Paciente");
        JButton btnLimpar = new JButton("Limpar / Novo");
        panelBotoes.add(btnSalvar); panelBotoes.add(btnLimpar); painelPrincipal.add(panelBotoes, BorderLayout.SOUTH);

        btnImg.addActionListener(e -> {
            JFileChooser fc = new JFileChooser();
            if (fc.showOpenDialog(this) == JFileChooser.APPROVE_OPTION) {
                caminhosTemporariosImagens.add(fc.getSelectedFile().getAbsolutePath());
                listModelImagens.addElement(fc.getSelectedFile().getName());
            }
        });

        btnSalvar.addActionListener(e -> {
            if (txtNome.getText().trim().isEmpty()) {
                JOptionPane.showMessageDialog(this, "O campo 'Nome Completo' é obrigatório!", "Validação", JOptionPane.WARNING_MESSAGE);
                return;
            }
            String cpfDigitado = txtCpf.getText().trim();
            if (cpfDigitado.isEmpty()) {
                JOptionPane.showMessageDialog(this, "O campo 'CPF' é obrigatório!", "Validação", JOptionPane.WARNING_MESSAGE);
                return;
            }
            if (!isCpfValido(cpfDigitado)) {
                JOptionPane.showMessageDialog(this, "O número de CPF digitado é inválido!", "Erro de Validação", JOptionPane.ERROR_MESSAGE);
                return;
            }
            if (txtDataNascimento.getText().trim().isEmpty()) {
                JOptionPane.showMessageDialog(this, "A 'Data de Nascimento' é obrigatória!", "Validação", JOptionPane.WARNING_MESSAGE);
                return;
            }

            LocalDate dataNasc;
            try {
                dataNasc = LocalDate.parse(txtDataNascimento.getText().trim(), formatter);
                if (dataNasc.isAfter(LocalDate.now())) {
                    JOptionPane.showMessageDialog(this, "A data de nascimento não pode ser futura!", "Erro de Validação", JOptionPane.ERROR_MESSAGE);
                    return;
                }
            } catch (Exception ex) {
                JOptionPane.showMessageDialog(this, "Formato de data inválido! Use DD/MM/AAAA", "Erro de Data", JOptionPane.ERROR_MESSAGE);
                return;
            }

            try {
                Paciente p = (idPacienteEmEdicao == null) ? new Paciente() : repository.findById(idPacienteEmEdicao).orElse(new Paciente());
                p.setNome(txtNome.getText().trim()); p.setTelefone(txtTelefone.getText().trim()); p.setCpf(cpfDigitado.replaceAll("[^0-9]", "")); p.setEndereco(txtEndereco.getText().trim());
                p.setCondicaoClinica((String) cbDoencas.getSelectedItem()); p.setAnamnese(txtAnamnese.getText()); p.setEvolucao(txtEvolucao.getText());
                p.setDataNascimento(dataNasc);

                if (p.getIdade() < 0) {
                    JOptionPane.showMessageDialog(this, "A idade calculada não pode ser inferior a zero!", "Erro de Validação", JOptionPane.ERROR_MESSAGE);
                    return;
                }

                if (!caminhosTemporariosImagens.isEmpty()) {
                    List<String> salvos = p.getCaminhosImagens() != null ? new ArrayList<>(p.getCaminhosImagens()) : new ArrayList<>();
                    File dir = new File("C:/fisioterapia/imagens/"); if (!dir.exists()) dir.mkdirs();
                    for (String s : caminhosTemporariosImagens) {
                        File orig = new File(s); File dest = new File(dir, UUID.randomUUID().toString() + "_" + orig.getName());
                        Files.copy(orig.toPath(), dest.toPath(), StandardCopyOption.REPLACE_EXISTING);
                        salvos.add(dest.getAbsolutePath());
                    }
                    p.setCaminhosImagens(salvos);
                }
                repository.save(p);
                idPacienteEmEdicao = null; btnSalvar.setText("Salvar Paciente");
                atualizarTabela(); limparCampos();
                JOptionPane.showMessageDialog(this, "Paciente gravado com sucesso!");
            } catch (Exception ex) { JOptionPane.showMessageDialog(this, "Erro ao processar: " + ex.getMessage()); }
        });

        btnLimpar.addActionListener(e -> { idPacienteEmEdicao = null; btnSalvar.setText("Salvar Paciente"); limparCampos(); });
        return painelPrincipal;
    }
    private JPanel criarPainelConsulta() {
        JPanel painelConsulta = new JPanel(new BorderLayout(10, 10));
        JPanel panelBusca = new JPanel(new BorderLayout(5, 5));
        JTextField txtBuscar = new JTextField(); panelBusca.setBorder(BorderFactory.createTitledBorder("Buscar Paciente"));
        panelBusca.add(new JLabel(" Nome: "), BorderLayout.WEST); panelBusca.add(txtBuscar, BorderLayout.CENTER);
        painelConsulta.add(panelBusca, BorderLayout.NORTH);

        tableModel = new DefaultTableModel(new String[]{"ID", "Nome Completo", "CPF", "Idade", "Telefone", "Endereço", "Condição", "Anamnese", "Evolução", "Imagens"}, 0) {
            @Override public boolean isCellEditable(int r, int c) { return false; }
        };
        tabelaPacientes = new JTable(tableModel);
        javax.swing.table.TableRowSorter<DefaultTableModel> sorter = new javax.swing.table.TableRowSorter<>(tableModel);
        tabelaPacientes.setRowSorter(sorter);

        txtBuscar.getDocument().addDocumentListener(new javax.swing.event.DocumentListener() {
            private void f() { String t = txtBuscar.getText().trim(); sorter.setRowFilter(t.isEmpty() ? null : RowFilter.regexFilter("(?i)" + t, 1)); }
            @Override public void insertUpdate(javax.swing.event.DocumentEvent e) { f(); }
            @Override public void removeUpdate(javax.swing.event.DocumentEvent e) { f(); }
            @Override public void changedUpdate(javax.swing.event.DocumentEvent e) { f(); }
        });

        painelConsulta.add(new JScrollPane(tabelaPacientes), BorderLayout.CENTER);

        JPanel panelAcoes = new JPanel(new FlowLayout(FlowLayout.RIGHT, 5, 5));
        JButton btnFicha = new JButton("📄 Ver Ficha");
        JButton btnAlt = new JButton("✏️ Alterar");
        JButton btnExc = new JButton("❌ Excluir");
        JButton btnVis = new JButton("👁️ Ver Imagem");
        panelAcoes.add(btnFicha); panelAcoes.add(btnAlt); panelAcoes.add(btnExc); panelAcoes.add(btnVis);
        painelConsulta.add(panelAcoes, BorderLayout.SOUTH);

        btnVis.addActionListener(e -> abrirVisualizadorImagem());
        
        btnExc.addActionListener(e -> {
            int lv = tabelaPacientes.getSelectedRow();
            if (lv != -1 && JOptionPane.showConfirmDialog(this, "Excluir?", "Confirmar", JOptionPane.YES_NO_OPTION) == JOptionPane.YES_OPTION) {
                repository.deleteById((Long) tableModel.getValueAt(tabelaPacientes.convertRowIndexToModel(lv), 0));
                atualizarTabela();
            }
        });

        btnAlt.addActionListener(e -> {
            int lv = tabelaPacientes.getSelectedRow();
            if (lv == -1) return;
            idPacienteEmEdicao = (Long) tableModel.getValueAt(tabelaPacientes.convertRowIndexToModel(lv), 0);
            Paciente p = repository.findById(idPacienteEmEdicao).orElse(null);
            if (p != null) {
                txtNome.setText(p.getNome()); txtTelefone.setText(p.getTelefone()); txtCpf.setText(p.getCpf()); txtEndereco.setText(p.getEndereco());
                txtDataNascimento.setText(p.getDataNascimento() != null ? p.getDataNascimento().format(formatter) : "");
                cbDoencas.setSelectedItem(p.getCondicaoClinica()); txtAnamnese.setText(p.getAnamnese()); txtEvolucao.setText(p.getEvolucao());
                btnSalvar.setText("Confirmar Alteração 💾"); tabbedPane.setSelectedIndex(0);
            }
        });

        btnFicha.addActionListener(e -> {
            int lv = tabelaPacientes.getSelectedRow(); if (lv == -1) return;
            Paciente p = repository.findById((Long) tableModel.getValueAt(tabelaPacientes.convertRowIndexToModel(lv), 0)).orElse(null);
            if (p != null) {
                JDialog tf = new JDialog(this, "Ficha - " + p.getNome(), true); tf.setSize(550, 550); tf.setLocationRelativeTo(this);
                JTextArea af = new JTextArea(); af.setEditable(false); af.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));
                af.setFont(new Font("Monospaced", Font.PLAIN, 12));
                
                // CORRIGIDO: Agora acessa a variável de classe lblDra de forma segura
                af.setText("======================================================\n" +
                           "  PROFISSIONAL RESPON.: " + lblDra.getText() + "\n" +
                           "======================================================\n\n" +
                           "ID: " + p.getId() + "\nNome: " + p.getNome() + "\nCPF: " + p.getCpf() + "\nIdade: " + p.getIdade() + " anos\nEndereço: " + p.getEndereco() + "\nCondição: " + p.getCondicaoClinica() + "\n\nAnamnese:\n" + p.getAnamnese() + "\n\nEvolução:\n" + p.getEvolucao());
                tf.add(new JScrollPane(af)); tf.setVisible(true);
            }
        });

        return painelConsulta;
    }

    private void abrirVisualizadorImagem() {
        int lv = tabelaPacientes.getSelectedRow(); if (lv == -1) return;
        Paciente p = repository.findById((Long) tableModel.getValueAt(tabelaPacientes.convertRowIndexToModel(lv), 0)).orElse(null);
        if (p != null && p.getCaminhosImagens() != null && !p.getCaminhosImagens().isEmpty()) {
            JDialog jv = new JDialog(this, "Visualizador", true); jv.setSize(500, 500); jv.setLocationRelativeTo(this);
            Image img = new ImageIcon(p.getCaminhosImagens().get(0)).getImage().getScaledInstance(450, 420, Image.SCALE_SMOOTH);
            jv.add(new JScrollPane(new JLabel(new ImageIcon(img)))); jv.setVisible(true);
        }
    }

    public void atualizarTabela() {
        if (tableModel == null) return; tableModel.setRowCount(0);
        for (Paciente p : repository.findAll()) {
            int imgs = p.getCaminhosImagens() != null ? p.getCaminhosImagens().size() : 0;
            tableModel.addRow(new Object[]{p.getId(), p.getNome(), p.getCpf(), p.getDataNascimento() != null ? p.getIdade() + " anos" : "N/I", p.getTelefone(), p.getEndereco(), p.getCondicaoClinica(), p.getAnamnese(), p.getEvolucao(), imgs + " arquivo(s)"});
        }
        tableModel.fireTableDataChanged();
    }

    private void limparCampos() {
        txtNome.setText(""); txtTelefone.setText(""); txtCpf.setText(""); txtDataNascimento.setText(""); txtEndereco.setText(""); txtEvolucao.setText("");
        txtAnamnese.setText("1. QUEIXA PRINCIPAL:\n\n2. HISTÓRICO DA DOENÇA:\n\n3. LOCAL E TIPO DA DOR:\n\n4. FATORES DE PIORA/MELHORA:\n\n5. HISTÓRICO MÉDICO:\n\n6. MEDICAMENTOS:\n\n7. ESTILO DE VIDA:");
        txtAnamnese.setCaretPosition(0);
        caminhosTemporariosImagens.clear(); if (listModelImagens != null) listModelImagens.clear();
    }
}
