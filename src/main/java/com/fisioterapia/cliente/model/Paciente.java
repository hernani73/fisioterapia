package com.fisioterapia.cliente.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;

@Entity
public class Paciente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nome;
    private String telefone;
    private String cpf;
    private LocalDate dataNascimento;
    private String endereco;

    @Column(columnDefinition = "TEXT")
    private String anamnese;

    private String condicaoClinica;

    @Column(columnDefinition = "TEXT")
    private String evolucao;

      @ElementCollection(fetch = FetchType.EAGER) // Força o Spring a carregar os caminhos das fotos junto com o prontuário
    private List<String> caminhosImagens;

    // Método utilitário para calcular a idade em tempo real
    public int getIdade() {
        if (this.dataNascimento != null) {
            return Period.between(this.dataNascimento, LocalDate.now()).getYears();
        }
        return 0;
    }

    // Getters e Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getTelefone() { return telefone; }
    public void setTelefone(String telefone) { this.telefone = telefone; }
    public String getCpf() { return cpf; }
    public void setCpf(String cpf) { this.cpf = cpf; }
    public LocalDate getDataNascimento() { return dataNascimento; }
    public void setDataNascimento(LocalDate dataNascimento) { this.dataNascimento = dataNascimento; }
    public String getEndereco() { return endereco; }
    public void setEndereco(String endereco) { this.endereco = endereco; }
    public String getAnamnese() { return anamnese; }
    public void setAnamnese(String anamnese) { this.anamnese = anamnese; }
    public String getCondicaoClinica() { return condicaoClinica; }
    public void setCondicaoClinica(String condicaoClinica) { this.condicaoClinica = condicaoClinica; }
    public String getEvolucao() { return evolucao; }
    public void setEvolucao(String evolucao) { this.evolucao = evolucao; }
    public List<String> getCaminhosImagens() { return caminhosImagens; }
    public void setCaminhosImagens(List<String> caminhosImagens) { this.caminhosImagens = caminhosImagens; }
}
