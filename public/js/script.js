// ==========================================
// HEADER: sombra ao rolar + menu mobile
// ==========================================

const header = document.querySelector(".header");
const nav = document.getElementById("menu");
const menuMobile = document.getElementById("menuMobile");
const btnTopo = document.getElementById("btnTopo");

window.addEventListener("scroll", () => {
    header.classList.toggle("fixo", window.scrollY > 20);
    btnTopo.classList.toggle("visivel", window.scrollY > 400);
});

menuMobile.addEventListener("click", () => {
    nav.classList.toggle("ativo");
});

// Fecha o menu mobile ao clicar em um link
nav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => nav.classList.remove("ativo"));
});

// Botão voltar ao topo
btnTopo.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
});


// ==========================================
// CONTADORES ANIMADOS (estatísticas)
// ==========================================

function animarContador(elemento) {
    const alvo = parseInt(elemento.dataset.target, 10) || 0;
    const sufixo = elemento.dataset.suffix || "";
    const duracao = 1600;
    const inicio = performance.now();

    function passo(agora) {
        const progresso = Math.min((agora - inicio) / duracao, 1);
        const valor = Math.floor(progresso * alvo);

        elemento.textContent = valor.toLocaleString("pt-BR") + sufixo;

        if (progresso < 1) {
            requestAnimationFrame(passo);
        } else {
            elemento.textContent = alvo.toLocaleString("pt-BR") + sufixo;
        }
    }

    requestAnimationFrame(passo);
}

const contadores = document.querySelectorAll(".contador");

if (contadores.length) {
    const observerContadores = new IntersectionObserver((entradas) => {
        entradas.forEach(entrada => {
            if (entrada.isIntersecting) {
                animarContador(entrada.target);
                observerContadores.unobserve(entrada.target);
            }
        });
    }, { threshold: 0.5 });

    contadores.forEach(c => observerContadores.observe(c));
}


// ==========================================
// ANIMAÇÃO DE ENTRADA AO ROLAR
// ==========================================

const elementosRevelar = document.querySelectorAll(
    ".passo, .categoria-card, .depoimento, .futuro-card, .faq-item"
);

elementosRevelar.forEach(el => el.classList.add("reveal"));

const observerRevelar = new IntersectionObserver((entradas) => {
    entradas.forEach(entrada => {
        if (entrada.isIntersecting) {
            entrada.target.classList.add("mostrar");
            observerRevelar.unobserve(entrada.target);
        }
    });
}, { threshold: 0.15 });

elementosRevelar.forEach(el => observerRevelar.observe(el));


// ==========================================
// FAQ (acordeão)
// ==========================================

document.querySelectorAll(".faq-question").forEach(botao => {
    botao.addEventListener("click", () => {
        const item = botao.closest(".faq-item");
        const jaAberto = item.classList.contains("aberto");

        document.querySelectorAll(".faq-item.aberto").forEach(aberto => {
            aberto.classList.remove("aberto");
        });

        if (!jaAberto) {
            item.classList.add("aberto");
        }
    });
});


// ==========================================
// UPLOAD: mostrar nome do arquivo escolhido
// ==========================================

const inputImagemUI = document.getElementById("imagem");
const nomeArquivoUI = document.getElementById("nomeArquivo");

if (inputImagemUI) {
    inputImagemUI.addEventListener("change", () => {
        if (inputImagemUI.files && inputImagemUI.files.length > 0) {
            nomeArquivoUI.textContent = inputImagemUI.files[0].name;
        } else {
            nomeArquivoUI.textContent = "Escolher foto do problema";
        }
    });
}


// ==========================================
// FORMULÁRIO DE CONTATO (front-end apenas)
// ==========================================

const formContato = document.getElementById("formContato");
const contatoMsg = document.getElementById("contatoMsg");

if (formContato) {
    formContato.addEventListener("submit", (evento) => {
        evento.preventDefault();

        contatoMsg.textContent = "Mensagem enviada! Em breve entraremos em contato.";
        formContato.reset();

        setTimeout(() => {
            contatoMsg.textContent = "";
        }, 5000);
    });
}


// ==========================================
// ANALISAR PROBLEMA (chama /api/analisar)
// ==========================================
// Este é o ÚNICO handler do botão "Analisar Problema".
// O HTML já chama esta função via onclick="analisarProblema()",
// então NÃO adicione um addEventListener extra no btnAnalisar
// (isso causava dois envios conflitantes e um erro de JS que
// travava o clique).

async function analisarProblema() {

    const inputImagem = document.getElementById("imagem");
    const problema = document.getElementById("problema");
    const resultado = document.getElementById("resultadoTutorial");
    const botao = document.getElementById("btnAnalisar");

    // Verificar imagem
    if (!inputImagem.files || inputImagem.files.length === 0) {
        resultado.innerHTML = `
            <div class="bot-erro">
                <h3>📷 Foto necessária</h3>
                <p>Escolha uma foto primeiro.</p>
            </div>
        `;
        return;
    }

    const imagem = inputImagem.files[0];

    // Verificar se é imagem
    if (!imagem.type.startsWith("image/")) {
        resultado.innerHTML = `
            <div class="bot-erro">
                <h3>❌ Arquivo inválido</h3>
                <p>O arquivo escolhido não é uma imagem.</p>
            </div>
        `;
        return;
    }

    // Checar tamanho no cliente antes de enviar (o servidor também checa)
    const TAMANHO_MAXIMO = 10 * 1024 * 1024;
    if (imagem.size > TAMANHO_MAXIMO) {
        resultado.innerHTML = `
            <div class="bot-erro">
                <h3>📦 Arquivo muito grande</h3>
                <p>Escolha uma foto de até 10MB.</p>
            </div>
        `;
        return;
    }

    // Mostrar carregando
    botao.disabled = true;

    resultado.innerHTML = `
        <div class="bot-loading">
            <i class="fa-solid fa-gear"></i>
            <h3>Digital Reform</h3>
            <p>Gerando seu tutorial visual...</p>
        </div>
    `;

    // Criar FormData — os nomes dos campos ("foto", "problema") têm
    // que bater exatamente com o que o server.js espera.
    const formData = new FormData();
    formData.append("foto", imagem);
    formData.append("problema", problema.value);

    try {

        console.log("📤 Enviando imagem para o servidor...");

        const resposta = await fetch("/api/analisar", {
            method: "POST",
            body: formData
        });

        console.log("📥 Resposta recebida:", resposta.status);

        const dados = await resposta.json();

        console.log("📦 Dados recebidos:", dados);

        if (!resposta.ok) {
            throw new Error(
                dados.detalhes ||
                dados.erro ||
                "Erro no servidor."
            );
        }

        if (!dados.imagem) {
            throw new Error("O servidor não retornou a imagem do tutorial.");
        }

        // Mostrar tutorial
        resultado.innerHTML = `
            <div class="bot-resposta">
                <h3>🤖 Digital Reform</h3>
                <p>Seu tutorial visual foi gerado:</p>
            </div>
        `;

        const containerResposta = resultado.querySelector(".bot-resposta");

        const imgTutorial = document.createElement("img");
        imgTutorial.src = dados.imagem;
        imgTutorial.alt = "Tutorial visual de manutenção";
        imgTutorial.style.width = "100%";
        imgTutorial.style.maxWidth = "900px";
        imgTutorial.style.display = "block";
        imgTutorial.style.margin = "20px auto";
        imgTutorial.style.borderRadius = "12px";

        containerResposta.appendChild(imgTutorial);

        // Exibir as legendas reais (texto gerado à parte, não vem "dentro" da imagem)
        if (Array.isArray(dados.legendas) && dados.legendas.length > 0) {
            const listaPassos = document.createElement("ol");
            listaPassos.style.textAlign = "left";
            listaPassos.style.maxWidth = "900px";
            listaPassos.style.margin = "16px auto";
            listaPassos.style.lineHeight = "1.6";

            dados.legendas.forEach((passo) => {
                const item = document.createElement("li");
                item.textContent = passo;
                listaPassos.appendChild(item);
            });

            containerResposta.appendChild(listaPassos);
        }

        console.log("✅ Tutorial exibido no site!");

    } catch (erro) {

        console.error("❌ Erro:", erro);

        resultado.innerHTML = `
            <div class="bot-erro">
                <h3>❌ Erro</h3>
                <p>${erro.message}</p>
            </div>
        `;

    } finally {
        botao.disabled = false;
    }
}