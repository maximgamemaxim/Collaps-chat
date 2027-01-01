
    var DB_URL = "https://max-chat-f9319-default-rtdb.europe-west1.firebasedatabase.app";
    var firebaseConfig = {
        apiKey: "AIzaSyDdey6ZroD4KsiPiD2dnVfQe3I3OW3MPV8",
        authDomain: "collapschatproxy.makcimgamemakcim.workers.dev",
        databaseURL: DB_URL,
        projectId: "max-chat-f9319"
    };

    var db = null;
    try {
        if (window.firebase && firebase.initializeApp) {
            firebase.initializeApp(firebaseConfig);
            db = firebase.database();
        }
    } catch (e) {
        console.warn('Firebase SDK init failed, REST fallback will be used:', e);
    }

    // стабильный id создателя для этого браузера
    var creatorId = localStorage.getItem('collaps_creator_id');
    if (!creatorId) {
        creatorId = 'bf_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('collaps_creator_id', creatorId);
    }

    // Глобальные обработчики для inline onclick в разметке (не переименовываются обфускатором)
    window.deleteBot = function(id){ return deleteBot(id); };
    window.copyToken = function(t){ return copyToken(t); };

    function randSecret() {
        var s = '';
        var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        if (window.crypto && crypto.getRandomValues) {
            var arr = new Uint32Array(32);
            crypto.getRandomValues(arr);
            for (var i = 0; i < arr.length; i++) s += chars.charAt(arr[i] % chars.length);
            return s;
        }
        for (var j = 0; j < 32; j++) s += chars.charAt(Math.floor(Math.random() * chars.length));
        return s;
    }

    function makePushId() {
        return 'bot_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
    }

    function esc(s) {
        return (s || '').replace(/[&<>"]/g, function (m) {
            return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[m];
        });
    }

    function errText(e) {
        if (!e) return 'unknown error';
        return e.message || e.code || String(e);
    }

    function setMsg(t, ok) {
        var e = document.getElementById('create-msg');
        e.textContent = t;
        e.className = 'msg ' + (ok ? 'ok' : 'err');
    }

    async function restGet(path) {
        var r = await fetch(DB_URL + '/' + path + '.json');
        if (!r.ok) throw new Error('REST GET ' + r.status + ': ' + await r.text());
        return await r.json();
    }

    async function restSet(path, data) {
        var r = await fetch(DB_URL + '/' + path + '.json', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!r.ok) throw new Error('REST PUT ' + r.status + ': ' + await r.text());
        return await r.json();
    }

    async function getUsers() {
        if (db) {
            try {
                var snap = await db.ref('users').once('value');
                return snap.val() || {};
            } catch (e) {
                console.warn('SDK read failed, trying REST:', e);
            }
        }
        return (await restGet('users')) || {};
    }

    async function saveUser(id, data) {
        if (db) {
            try {
                await db.ref('users/' + id).set(data);
                return;
            } catch (e) {
                console.warn('SDK write failed, trying REST:', e);
            }
        }
        await restSet('users/' + id, data);
    }

    document.getElementById('create-btn').addEventListener('click', async function () {
        var btn = document.getElementById('create-btn');
        var name = document.getElementById('f-name').value.trim();
        var uname = document.getElementById('f-uname').value.trim().replace(/^@/, '').toLowerCase();
        var bio = document.getElementById('f-bio').value.trim();
        try {
            if (!name) { setMsg('Введите имя бота', false); return; }
            if (!/^[a-z0-9_]+$/.test(uname)) { setMsg('Юзернейм: только латиница, цифры и _', false); return; }
            btn.disabled = true;
            btn.textContent = 'Создаю…';
            setMsg('Проверяю юзернейм…', true);

            var users = await getUsers();
            var taken = Object.keys(users).some(function (k) { return users[k] && users[k].searchUsername === uname; });
            if (taken) { setMsg('Юзернейм @' + uname + ' уже занят', false); return; }

            var botId = db ? db.ref('users').push().key : makePushId();
            var secret = randSecret();
            var bot = {
                id: botId,
                username: name,
                searchUsername: uname,
                isBot: true,
                botType: 'api',
                ownerId: creatorId,
                apiSecret: secret,
                bio: bio || 'Бот Collaps Chat',
                avatar: 'https://ui-avatars.com/api/?name=' + encodeURIComponent(name) + '&background=8e44ad&color=fff&size=128',
                email: '', password: '', stars: 0, grant: false, checkReal: false, special: false, ban: false,
                createdAt: Date.now(), lastSeen: Date.now(), online: false
            };
            await saveUser(botId, bot);

            document.getElementById('f-name').value = '';
            document.getElementById('f-uname').value = '';
            document.getElementById('f-bio').value = '';
            setMsg('Готово! Токен ниже: ' + botId + ':' + secret, true);
            await renderBots();
        } catch (e) {
            console.error(e);
            setMsg('Ошибка: ' + errText(e), false);
            alert('Ошибка создания токена:\n' + errText(e) + '\n\nОткрой F12 → Console, если нужно прислать точную ошибку.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Создать бота и получить токен';
        }
    });

    function copyToken(t) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(t).then(function () { alert('Токен скопирован'); });
        } else {
            prompt('Скопируйте токен:', t);
        }
    }

    async function deleteBot(id) {
        if (!confirm('Удалить бота?')) return;
        try {
            if (db) await db.ref('users/' + id).remove();
            else await fetch(DB_URL + '/users/' + id + '.json', { method: 'DELETE' });
            await renderBots();
        } catch (e) {
            alert('Ошибка удаления: ' + errText(e));
        }
    }

    async function renderBots() {
        var box = document.getElementById('bots-list');
        try {
            var users = await getUsers();
            var mine = Object.keys(users).map(function (k) { return users[k]; })
                .filter(function (u) { return u && u.isBot && u.botType === 'api' && u.ownerId === creatorId; });
            if (!mine.length) {
                box.innerHTML = '<div class="empty">У вас пока нет ботов. Создайте первого выше.</div>';
                return;
            }
            box.innerHTML = mine.map(function (u) {
                var token = u.id + ':' + u.apiSecret;
                return '<div class="bot">' +
                    '<div class="bot-top"><div><span class="bot-name">' + esc(u.username) + '</span> <span class="bot-uname">@' + esc(u.searchUsername) + '</span></div>' +
                    '<button class="danger" onclick="deleteBot(\'' + u.id + '\')">Удалить</button></div>' +
                    '<div class="token"><code>' + esc(token) + '</code><button onclick="copyToken(\'' + esc(token) + '\')">Копировать</button></div>' +
                    '</div>';
            }).join('');
        } catch (e) {
            console.error(e);
            box.innerHTML = '<div class="empty err">Ошибка загрузки ботов: ' + esc(errText(e)) + '</div>';
        }
    }

    renderBots();
