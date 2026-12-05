import express from "express";

const app = express();

const prescricoes = [
  {
    id_externo: 22,
    leito_id: 12,
    paciente: "Carlos Eduardo Silva",
    setor: "CLINICA MEDICA",
    medicamentos: [
      { id: 1, 
        nome: "Dipirona 500mg",
        quantidade: 2 }
    ]
  },
  {
    id_externo: 25,
    leito_id: 15,
    paciente: "Mariana Souza Costa",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 2, 
        nome: "Amoxicilina 500mg", 
        quantidade: 2 }
    ]
  },
  {
    id_externo: 26,
    leito_id: 16,
    paciente: "João Pedro Almeida",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 3, 
        nome: "Omeprazol 20mg", 
        quantidade: 1 }
    ]
  },
  {
    id_externo: 27,
    leito_id: 4,
    paciente: "Ana Beatriz Oliveira",
    setor: "UTI ADULTO",
    medicamentos: [
      { id: 4, 
        nome: "Paracetamol 750mg", 
        quantidade: 3 },
      { id: 5, 
        nome: "Ibuprofeno 600mg", 
        quantidade: 2 }
    ]
  },
  {
    id_externo: 28,
    leito_id: 8,
    paciente: "Roberto Mendes Lima",
    setor: "UTI ADULTO",
    medicamentos: [
      { id: 6, 
        nome: "Ceftriaxona 1g", 
        quantidade: 1 },
      { id: 1, 
        nome: "Dipirona 500mg", 
        quantidade: 2 }
    ]
  },
  {
    id_externo: 29,
    leito_id: 19,
    paciente: "Fernanda Rocha Santos",
    setor: "CLINICA MEDICA",
    medicamentos: [
      { id: 7, 
        nome: "Losartana 50mg", 
        quantidade: 1 },
      { id: 8, 
        nome: "Hidroclorotiazida 25mg", 
        quantidade: 1 }
    ]
  },
  {
    id_externo: 30,
    leito_id: 3,
    paciente: "Lucas Pereira Martins",
    setor: "UTI ADULTO",
    medicamentos: [
      { id: 9, 
        nome: "Azitromicina 500mg", 
        quantidade: 1 },
      { id: 10, 
        nome: "Prednisona 20mg", 
        quantidade: 2 },
      { id: 3, 
        nome: "Omeprazol 20mg", 
        quantidade: 1 }
    ]
  },
  {
    id_externo: 31,
    leito_id: 10,
    paciente: "Patrícia Gomes Ferreira",
    setor: "CLINICA MEDICA",
    medicamentos: [
      { id: 11, 
        nome: "Enoxaparina 40mg", 
        quantidade: 1 },
      { id: 12, 
        nome: "Ondansetrona 8mg", 
        quantidade: 2 }
    ]
  },
  {
    id_externo: 32,
    leito_id: 7,
    paciente: "Rafael Nogueira Dias",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 1, 
        nome: "Dipirona 500mg", 
        quantidade: 0 }
    ]
  }
];

const enviadas = new Set<string>();
let indice = 0;
let timer: NodeJS.Timeout;

async function enviarProxima() {
  if (indice >= prescricoes.length) {
    clearInterval(timer);
    console.log("Todas as prescrições foram processadas. Envios encerrados.");
    return;
  }

  const item = prescricoes[indice];
  indice++;

  const chave = `${item.id_externo}-${item.leito_id}`;
  if (enviadas.has(chave)) {
    console.warn(`Aviso: A prescrição ${item.id_externo} já foi enviada para o leito ${item.leito_id}.`);
    return;
  }

  try {
    const res = await fetch("https://farmahosp-bh74.onrender.com/prescricoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, data_emissao: new Date().toISOString() })
    });

    if (res.ok) {
      enviadas.add(chave);
      console.log(`Prescrição ${item.id_externo} enviada para o leito ${item.leito_id} (${res.status})`);
    }
  } catch {}
}

app.get("/prescricoes", (_req, res) => res.json(prescricoes));

app.listen(3000, () => {
  enviarProxima();
  timer = setInterval(enviarProxima, 150_000);
});