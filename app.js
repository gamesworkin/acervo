import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, set, push, onValue, get } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

// =========================================================================
// COLOQUE SUAS CREDENCIAIS DO FIREBASE ABAIXO:
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyDkPNsP0kWCjqs71NOJB80j1ObIZbIpCe0",
  authDomain: "acervo-pessoal-fea55.firebaseapp.com",
  database:"https://acervo-pessoal-fea55-default-rtdb.firebaseio.com/"
  projectId: "acervo-pessoal-fea55",
  storageBucket: "acervo-pessoal-fea55.firebasestorage.app",
  messagingSenderId: "496320997465",
  appId: "1:496320997465:web:6ab5393d20eff7a0af6948"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let currentUserId = null;
let currentCategoryId = 'all';

// Inicializar ícones Lucide
lucide.createIcons();

// --- AUTH & CONTROLE DE TELA ---
const authScreen = document.getElementById('auth-screen');
const appScreen = document.getElementById('app-screen');
const loginForm = document.getElementById('login-form');
const authError = document.getElementById('auth-error');
const logoutBtn = document.getElementById('logout-btn');

loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    signInWithEmailAndPassword(auth, email, password)
        .catch((error) => {
            authError.textContent = "Erro ao entrar: " + error.message;
        });
});

logoutBtn.addEventListener('click', () => {
    signOut(auth);
});

onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUserId = user.uid;
        authScreen.classList.add('hidden');
        appScreen.classList.remove('hidden');
        carregarDadosDoUsuario();
    } else {
        currentUserId = null;
        appScreen.classList.add('hidden');
        authScreen.classList.remove('hidden');
    }
});

// --- GERENCIAMENTO DE TEMA (SALVO NO UID) ---
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const htmlRoot = document.documentElement;

themeToggleBtn.addEventListener('click', () => {
    const currentTheme = htmlRoot.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    htmlRoot.setAttribute('data-theme', newTheme);

    if (currentUserId) {
        set(ref(db, `usuarios/${currentUserId}/preferencias/tema`), newTheme);
    }
});

function sincronizarTemaFirebase() {
    const themeRef = ref(db, `usuarios/${currentUserId}/preferencias/tema`);
    onValue(themeRef, (snapshot) => {
        const temaSalvo = snapshot.val();
        if (temaSalvo) {
            htmlRoot.setAttribute('data-theme', temaSalvo);
        }
    });
}

// --- DADOS E INTERFACE (CATEGORIAS E VÍDEOS) ---
function carregarDadosDoUsuario() {
    sincronizarTemaFirebase();
    escutarCategorias();
    escutarVideos();
}

// Modais
const videoModal = document.getElementById('video-modal');
const categoryModal = document.getElementById('category-modal');
const playerModal = document.getElementById('player-modal');

document.getElementById('btn-open-video-modal').onclick = () => videoModal.classList.remove('hidden');
document.getElementById('close-video-modal').onclick = () => videoModal.classList.add('hidden');
document.getElementById('btn-open-category-modal').onclick = () => categoryModal.classList.remove('hidden');
document.getElementById('close-category-modal').onclick = () => categoryModal.classList.add('hidden');
document.getElementById('close-player-modal').onclick = () => {
    playerModal.classList.add('hidden');
    document.getElementById('iframe-container').innerHTML = '';
};

// Criar Categoria
document.getElementById('category-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = document.getElementById('category-name').value;
    const catRef = ref(db, `usuarios/${currentUserId}/categorias`);
    const novaCat = push(catRef);

    set(novaCat, { nome }).then(() => {
        document.getElementById('category-name').value = '';
        categoryModal.classList.add('hidden');
    });
});

// Salvar Vídeo (Converte URL comum do YouTube em Embed automático)
document.getElementById('video-form').addEventListener('submit', (e) => {
    e.preventDefault();
    let url = document.getElementById('video-url').value;
    const titulo = document.getElementById('video-title').value;
    const thumbnail = document.getElementById('video-thumb').value;
    const categoriaId = document.getElementById('video-category-select').value;

    // Tratamento básico para transformar URL do YouTube em Embed
    if (url.includes('youtube.com/watch?v=')) {
        const videoId = url.split('v=')[1].split('&')[0];
        url = `https://www.youtube.com/embed/${videoId}`;
    } else if (url.includes('youtu.be/')) {
        const videoId = url.split('youtu.be/')[1].split('?')[0];
        url = `https://www.youtube.com/embed/${videoId}`;
    }

    const videoRef = ref(db, `usuarios/${currentUserId}/videos`);
    const novoVideo = push(videoRef);

    set(novoVideo, { titulo, embedUrl: url, thumbnail, categoriaId }).then(() => {
        document.getElementById('video-form').reset();
        videoModal.classList.add('hidden');
    });
});

// Ouvir Categorias em tempo real
function escutarCategorias() {
    const catRef = ref(db, `usuarios/${currentUserId}/categorias`);
    const catListEl = document.getElementById('categories-list');
    const selectEl = document.getElementById('video-category-select');

    onValue(catRef, (snapshot) => {
        catListEl.innerHTML = `<div class="category-item active" data-id="all">Todos os Vídeos</div>`;
        selectEl.innerHTML = `<option value="">Selecione uma Categoria</option>`;

        const data = snapshot.val();
        if (data) {
            Object.keys(data).forEach((id) => {
                const cat = data[id];
                // Item na Sidebar
                catListEl.innerHTML += `<div class="category-item" data-id="${id}">${cat.nome}</div>`;
                // Opção no select do modal
                selectEl.innerHTML += `<option value="${id}">${cat.nome}</option>`;
            });
        }

        // Eventos de clique nas categorias da sidebar
        document.querySelectorAll('.category-item').forEach(item => {
            item.addEventListener('click', (e) => {
                document.querySelectorAll('.category-item').forEach(i => i.classList.remove('active'));
                e.target.classList.add('active');
                currentCategoryId = e.target.getAttribute('data-id');
                document.getElementById('current-category-title').textContent = e.target.textContent;
                filtrarVideosNaTela();
            });
        });
    });
}

let cacheVideos = {};

function escutarVideos() {
    const videoRef = ref(db, `usuarios/${currentUserId}/videos`);
    onValue(videoRef, (snapshot) => {
        cacheVideos = snapshot.val() || {};
        filtrarVideosNaTela();
    });
}

function filtrarVideosNaTela() {
    const gridEl = document.getElementById('videos-grid');
    gridEl.innerHTML = '';

    Object.keys(cacheVideos).forEach((id) => {
        const video = cacheVideos[id];
        if (currentCategoryId === 'all' || video.categoriaId === currentCategoryId) {
            const card = document.createElement('div');
            card.className = 'video-card';
            card.innerHTML = `
                <div class="video-thumb-container">
                    <img src="${video.thumbnail}" alt="${video.titulo}">
                </div>
                <div class="video-info">
                    <h4>${video.titulo}</h4>
                </div>
            `;
            card.addEventListener('click', () => abrirPlayer(video.embedUrl));
            gridEl.appendChild(card);
        }
    });
}

function abrirPlayer(embedUrl) {
    const iframeContainer = document.getElementById('iframe-container');
    iframeContainer.innerHTML = `<iframe src="${embedUrl}?autoplay=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    playerModal.classList.remove('hidden');
}
