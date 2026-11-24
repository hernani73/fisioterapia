package com.fisioterapia.cliente.repository;

import com.fisioterapia.cliente.model.Paciente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PacienteRepository extends JpaRepository<Paciente, Long> {
    // Certifique-se de que é uma "interface" e que ela possui o "extends JpaRepository<Paciente, Long>"
}
