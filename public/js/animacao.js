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

    // Mostrar carregando
    botao.disabled = true;

    resultado.innerHTML = `
        <div class="bot-loading">
            <i class="fa-solid fa-gear"></i>
            <h3>Digital Reform</h3>
            <p>Gerando seu tutorial visual...</p>
        </div>
    `;

    // Criar FormData
    const formData = new FormData();

    formData.append("foto", imagem);
    formData.append("problema", problema.value);

    try {

        const resposta = await fetch("/api/analisar", {
            method: "POST",
            body: formData
        });

        const dados = await resposta.json();

        // Se o servidor retornar erro
        if (!resposta.ok) {

            throw new Error(
                dados.detalhes ||
                dados.erro ||
                "Erro no servidor."
            );
        }

        // Verificar se recebeu imagem
        if (!dados.imagem) {
            throw new Error("O servidor não retornou a imagem do tutorial.");
        }

        // Mostrar tutorial
        resultado.innerHTML = `
            <div class="bot-resposta">
                <h3>🤖 Digital Reform</h3>
                <p>Seu tutorial visual foi gerado:</p>
                <img
                    src="${dados.imagem}"
                    alt="Tutorial visual de manutenção"
                    style="width:100%; max-width:900px; display:block; margin:20px auto; border-radius:12px;"
                >
            </div>
        `;

    } catch (erro) {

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