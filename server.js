require("dotenv").config();

const express = require("express");
const path = require("path");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;

// ========================================
// VERIFICAR CHAVE
// ========================================

if (!process.env.POLLINATIONS_KEY) {
    console.error("❌ POLLINATIONS_KEY não encontrada.");
    console.error("Crie uma conta grátis em https://enter.pollinations.ai e gere uma chave sk_...");
    console.error("Depois coloque no seu .env assim: POLLINATIONS_KEY=sk_xxxxxxxx");
    process.exit(1);
}

// ========================================
// UPLOAD
// ========================================

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 10 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("O arquivo enviado não é uma imagem."));
        }
    }
});

// ========================================
// SERVIDOR
// ========================================

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ========================================
// PÁGINA PRINCIPAL
// ========================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ========================================
// TESTE
// ========================================

app.get("/teste", (req, res) => {
    res.json({ mensagem: "Servidor funcionando!" });
});

// ========================================
// ANALISAR FOTO
// ========================================

app.post(
    "/api/analisar",
    upload.single("foto"),
    async (req, res) => {

        console.log("");
        console.log("========================================");
        console.log("📷 NOVA ANÁLISE");
        console.log("========================================");

        try {

            // ------------------------------------------------
            // 1. VALIDAR ARQUIVO
            // ------------------------------------------------
            if (!req.file) {
                console.error("❌ Nenhum arquivo em req.file. Confira o nome do campo no FormData (deve ser 'foto').");
                return res.status(400).json({
                    erro: "Nenhuma imagem foi enviada."
                });
            }

            if (!req.file.buffer || req.file.buffer.length === 0) {
                console.error("❌ req.file.buffer está vazio.");
                return res.status(400).json({
                    erro: "A imagem chegou vazia ao servidor."
                });
            }

            const MIME_SUPORTADOS = ["image/png", "image/jpeg", "image/webp"];
            if (!MIME_SUPORTADOS.includes(req.file.mimetype)) {
                console.error("❌ MIME não suportado:", req.file.mimetype);
                return res.status(400).json({
                    erro: "Formato de imagem não suportado. Use PNG, JPEG ou WEBP."
                });
            }

            // ------------------------------------------------
            // 2. PEGAR PROBLEMA
            // ------------------------------------------------
            const problema = (req.body.problema || "").trim() || "Problema não informado";

            console.log("📁 Arquivo:", req.file.originalname);
            console.log("🖼️ Tipo:", req.file.mimetype);
            console.log("📦 Tamanho:", req.file.size, "bytes");
            console.log("🔧 Problema:", problema);

            // ------------------------------------------------
            // 3. PROMPT DA IMAGEM (quadrinhos, SEM texto corrido)
            // ------------------------------------------------
            // IMPORTANTE: modelos de imagem por difusão (kontext, flux, etc.)
            // não sabem escrever texto legível — eles desenham "garranchos"
            // que parecem letras. Por isso pedimos SÓ números e setas dentro
            // da imagem, e geramos as legendas de verdade separadamente (com
            // uma chamada de texto), exibindo-as em HTML.
            const promptImagem = `
Transforme a foto enviada em uma história em quadrinhos técnica de manutenção doméstica,
dividida em 4 painéis numerados (1, 2, 3, 4), mostrando passo a passo como resolver:
${problema}

ESTILO:
- Desenho técnico tipo manual de instruções, traço limpo, cores simples.
- 4 painéis separados por linhas finas, organizados em grade 2x2.
- Use a foto enviada como referência visual do objeto/peça em todos os painéis.
- Mostre mãos humanas realizando a ação quando fizer sentido.
- Use setas grandes indicando a direção do movimento ou a peça certa.
- Coloque apenas o NÚMERO do painel em um círculo no canto (1, 2, 3, 4) — SEM nenhuma frase, palavra ou legenda escrita dentro da imagem.
- Não invente peças que não aparecem na foto original.
- Não faça estilo artístico, aquarela ou abstrato — é um manual técnico.

SEGURANÇA:
Se envolver eletricidade, gás, fogo ou pressão, o painel 1 deve mostrar a ação de segurança
(ex: desligar o disjuntor, fechar o registro) antes de qualquer outra coisa.
`.trim();

            console.log("🤖 Enviando imagem para o Pollinations (kontext)...");

            // ------------------------------------------------
            // 4. CHAMADA AO POLLINATIONS (multipart, funciona em localhost)
            // ------------------------------------------------
            const form = new FormData();
            form.append(
                "image",
                new Blob([req.file.buffer], { type: req.file.mimetype }),
                req.file.originalname || "foto.jpg"
            );
            form.append("prompt", promptImagem);
            form.append("model", "kontext");

            const respostaFetch = await fetch("https://gen.pollinations.ai/v1/images/edits", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${process.env.POLLINATIONS_KEY}`
                },
                body: form
            });

            if (!respostaFetch.ok) {
                const textoErro = await respostaFetch.text();
                console.error("❌ Pollinations retornou erro:", respostaFetch.status, textoErro);
                return res.status(500).json({
                    erro: "O serviço de imagem retornou um erro.",
                    detalhes: textoErro
                });
            }

            const dadosResposta = await respostaFetch.json();
            console.log("📥 Resposta recebida do Pollinations.");

            // ------------------------------------------------
            // 5. EXTRAIR IMAGEM DA RESPOSTA
            // ------------------------------------------------
            // Formato esperado (compatível com OpenAI Images API):
            // { data: [ { b64_json: "..." } ] }  ou  { data: [ { url: "..." } ] }
            const item = dadosResposta?.data?.[0];

            let imagemBase64 = null;

            if (item?.b64_json) {
                imagemBase64 = item.b64_json;
            } else if (item?.url) {
                // Se vier como URL, baixamos e convertemos para base64
                const imgResp = await fetch(item.url);
                const arrayBuffer = await imgResp.arrayBuffer();
                imagemBase64 = Buffer.from(arrayBuffer).toString("base64");
            }

            if (!imagemBase64) {
                console.error("❌ Não encontrei imagem na resposta do Pollinations.");
                console.error(JSON.stringify(dadosResposta, null, 2));
                return res.status(500).json({
                    erro: "O serviço não retornou uma imagem.",
                    detalhes: "Veja o console do servidor para o JSON completo da resposta."
                });
            }

            console.log("✅ IMAGEM GERADA!");

            // ------------------------------------------------
            // 6. GERAR AS LEGENDAS DE VERDADE (texto, não imagem)
            //    Isso é o que garante instruções legíveis, já que a
            //    imagem em si só tem números e setas.
            // ------------------------------------------------
            let legendas = [];

            try {
                const promptTexto = `
Você é um assistente de manutenção doméstica. O usuário relatou este problema:
"${problema}"

Escreva exatamente 4 passos curtos e numerados para resolver esse problema com segurança,
em português, cada um com no máximo 15 palavras. Responda SOMENTE em formato JSON,
sem markdown, assim:
{"passos": ["passo 1...", "passo 2...", "passo 3...", "passo 4..."]}
`.trim();

                const respostaTexto = await fetch("https://gen.pollinations.ai/v1/chat/completions", {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${process.env.POLLINATIONS_KEY}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        model: "openai",
                        messages: [{ role: "user", content: promptTexto }],
                        response_format: { type: "json_object" }
                    })
                });

                const dadosTexto = await respostaTexto.json();
                const conteudo = dadosTexto?.choices?.[0]?.message?.content;

                if (conteudo) {
                    const json = JSON.parse(conteudo);
                    legendas = json.passos || [];
                }
            } catch (erroTexto) {
                console.error("⚠️ Não foi possível gerar as legendas (a imagem ainda será enviada):", erroTexto.message);
            }

            // ------------------------------------------------
            // 7. ENVIAR PARA O FRONTEND
            // ------------------------------------------------
            return res.json({
                imagem: `data:image/png;base64,${imagemBase64}`,
                legendas
            });

        } catch (erro) {

            console.error("");
            console.error("========================================");
            console.error("❌ ERRO:");
            console.error(erro);
            console.error("========================================");

            return res.status(500).json({
                erro: "Não foi possível gerar o tutorial.",
                detalhes: erro.message || String(erro)
            });

        }

    }
);

// ========================================
// ERROS DO UPLOAD
// ========================================

app.use((erro, req, res, next) => {
    console.error("❌ Erro no upload:", erro.message);
    res.status(400).json({
        erro: erro.message || "Erro ao enviar a imagem."
    });
});

// ========================================
// INICIAR SERVIDOR
// ========================================

app.listen(PORT, () => {
    console.log("");
    console.log("========================================");
    console.log("🚀 SERVIDOR INICIADO");
    console.log("========================================");
    console.log(`🌐 http://localhost:${PORT}`);
    console.log("🤖 Pollinations (kontext) conectado");
    console.log("========================================");
    console.log("");
});