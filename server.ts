import express from "express";

const LEITO_MIN = 1;
const LEITO_MAX = 30;

// Leitos ocupados pelas prescrições do seed.sql: 1001..1008
const LEITOS_DO_SEED = new Set([1, 2, 4, 7, 8, 9, 22, 25]);

// Catálogo de referência (mesmos nomes do seed.sql, ids = ordem de inserção)
const MEDICAMENTOS: Record<number, string> = {
  1: "Dipirona Sódica 500mg/mL Ampola 2mL",
  2: "Paracetamol 750mg Comprimido",
  3: "Omeprazol 40mg Frasco-Ampola",
  4: "Ceftriaxona Sódica 1g Frasco-Ampola IV",
  5: "Ondansetrona 2mg/mL Ampola 2mL",
  6: "Soro Fisiológico 0,9% Bolsa 500mL",
  7: "Ringer Lactato Bolsa 500mL",
  8: "Enoxaparina Sódica 40mg/0,4mL Seringa",
  9: "Heparina Sódica 5000UI/0,25mL Ampola",
  10: "Tramadol Cloridrato 50mg/mL Ampola",
  11: "Morfina Sulfato 10mg/mL Ampola 1mL",
  12: "Fentanila 0,05mg/mL Ampola 10mL",
};

type Setor = "UTI_ADULTO" | "ENFERMARIA" | "CLINICA_MEDICA";

interface ItemPrescricao {
  id: number;
  quantidade: number;
}

interface Prescricao {
  id_externo: number;
  leito_id: number;
  paciente: string;
  setor: Setor;
  medicamentos: ItemPrescricao[];
}

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

// "  joão   BATISTA da silva " -> "João Batista da Silva"
function padronizarNome(nome: string): string {
  return nome
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(" ")
    .map((parte, i) =>
      i > 0 && PARTICULAS.has(parte) ? parte : parte.charAt(0).toUpperCase() + parte.slice(1)
    )
    .join(" ");
}

// Chave para comparar nomes ignorando acento e caixa
function chaveNome(nome: string): string {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Leitos: 3, 5, 6, 10, 11, 12, 15, 16, 19 (livres no seed)
const prescricoesBase: Prescricao[] = [
  {
    id_externo: 22,
    leito_id: 12,
    paciente: "Carlos Eduardo Silva",
    setor: "CLINICA_MEDICA",
    medicamentos: [
      { id: 1, quantidade: 2 }
    ]
  },
  {
    id_externo: 25,
    leito_id: 15,
    paciente: "Mariana Souza Costa",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 2, quantidade: 2 }
    ]
  },
  {
    id_externo: 26,
    leito_id: 16,
    paciente: "João Pedro Almeida",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 3, quantidade: 1 }
    ]
  },
  {
    id_externo: 27,
    leito_id: 5, // antes 4 (leito do seed 1002)
    paciente: "Ana Beatriz Oliveira",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 4, quantidade: 3 },
      { id: 5, quantidade: 2 }
    ]
  },
  {
    id_externo: 28,
    leito_id: 6, // antes 8 (leito do seed 1007)
    paciente: "Roberto Mendes Lima",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 6, quantidade: 1 },
      { id: 1, quantidade: 2 }
    ]
  },
  {
    id_externo: 29,
    leito_id: 19,
    paciente: "Fernanda Rocha Santos",
    setor: "CLINICA_MEDICA",
    medicamentos: [
      { id: 7, quantidade: 1 },
      { id: 8, quantidade: 1 }
    ]
  },
  {
    id_externo: 30,
    leito_id: 3,
    paciente: "Lucas Pereira Martins",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 9, quantidade: 1 },
      { id: 10, quantidade: 2 },
      { id: 3, quantidade: 1 }
    ]
  },
  {
    id_externo: 31,
    leito_id: 10,
    paciente: "Patrícia Gomes Ferreira",
    setor: "CLINICA_MEDICA",
    medicamentos: [
      { id: 11, quantidade: 1 },
      { id: 12, quantidade: 2 }
    ]
  },
  {
    id_externo: 32,
    leito_id: 11, // antes 7 (leito do seed 1006)
    paciente: "Rafael Nogueira Dias",
    setor: "ENFERMARIA",
    medicamentos: [
      // quantidade 0 mantida de propósito (caso de teste de rejeição pela API)
      { id: 1, quantidade: 0 }
    ]
  }
];

// Nomes de pacientes sempre padronizados
const prescricoes: Prescricao[] = prescricoesBase.map((p) => ({
  ...p,
  paciente: padronizarNome(p.paciente),
}));

function validarPrescricoes(lista: Prescricao[]): void {
  const ids = new Set<number>();
  const leitos = new Set<number>();
  const pacientes = new Set<string>();
  const erros: string[] = [];

  for (const p of lista) {
    const rotulo = `Prescrição ${p.id_externo}`;

    if (ids.has(p.id_externo)) erros.push(`${rotulo}: id_externo repetido`);
    ids.add(p.id_externo);

    if (!Number.isInteger(p.leito_id) || p.leito_id < LEITO_MIN || p.leito_id > LEITO_MAX) {
      erros.push(`${rotulo}: leito_id ${p.leito_id} fora do intervalo ${LEITO_MIN}-${LEITO_MAX}`);
    }
    if (LEITOS_DO_SEED.has(p.leito_id)) {
      erros.push(`${rotulo}: leito ${p.leito_id} já é usado por uma prescrição do seed`);
    }
    if (leitos.has(p.leito_id)) erros.push(`${rotulo}: leito ${p.leito_id} já ocupado por outro paciente`);
    leitos.add(p.leito_id);

    const chave = chaveNome(p.paciente);
    if (pacientes.has(chave)) erros.push(`${rotulo}: paciente "${p.paciente}" repetido`);
    pacientes.add(chave);

    const idsMed = new Set<number>();
    for (const m of p.medicamentos) {
      if (!(m.id in MEDICAMENTOS)) erros.push(`${rotulo}: medicamento ${m.id} fora do catálogo`);
      if (idsMed.has(m.id)) erros.push(`${rotulo}: medicamento ${m.id} repetido na mesma prescrição`);
      idsMed.add(m.id);
      if (m.quantidade <= 0) {
        console.warn(`Aviso: ${rotulo} com quantidade ${m.quantidade} para "${MEDICAMENTOS[m.id]}" (esperado: rejeição pela API).`);
      }
    }
  }

  if (erros.length > 0) {
    throw new Error("Prescrições inválidas:\n - " + erros.join("\n - "));
  }
}

validarPrescricoes(prescricoes);

const app = express();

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
    } else {
      console.warn(`Prescrição ${item.id_externo} (leito ${item.leito_id}) rejeitada pela API (${res.status}).`);
    }
  } catch (erro) {
    console.error(`Falha ao enviar a prescrição ${item.id_externo}:`, erro);
  }
}

app.get("/prescricoes", (_req, res) => res.json(prescricoes));

app.listen(3000, () => {
  enviarProxima();
  timer = setInterval(enviarProxima, 180_000);
});
