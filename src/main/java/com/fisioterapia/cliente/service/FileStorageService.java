package com.fisioterapia.cliente.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class FileStorageService {

    // Define o diretório local no Windows para salvar as mídias
    private final String uploadDir = "C:/fisioterapia/imagens/";

    public String salvarImagem(MultipartFile arquivo) throws IOException {
        File diretorio = new File(uploadDir);
        if (!diretorio.exists()) {
            diretorio.mkdirs(); // Cria as pastas se não existirem
        }

        // Gera um nome único para evitar sobrescrever arquivos com o mesmo nome
        String nomeArquivo = UUID.randomUUID().toString() + "_" + arquivo.getOriginalFilename();
        Path caminhoCompleto = Paths.get(uploadDir + nomeArquivo);
        
        Files.write(caminhoCompleto, arquivo.getBytes());

        return caminhoCompleto.toString(); // Retorna o caminho do Windows absoluto salvo
    }
}
