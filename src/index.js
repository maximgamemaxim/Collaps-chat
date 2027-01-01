
    /* ============================================================
       COLLAPS CHAT — hardened client (see SECURITY.md)
       Публичные профили: profiles/{uid}
       Приватные данные:  users/{uid}
       Индекс чатов:      chatIndex/{uid}/{cid}
       Сообщения:         messages/{cid}/{mid}  (новые чаты)
       Истории:           userStories/{uid}/{sid}
    ============================================================ */

    // ── CONFIG ──────────────────────────────────────────────
    // ВАЖНО: эти идентификаторы публичны по дизайну Firebase/OAuth.
    // Их обфускация затрудняет массовый сбор, но НЕ является секретом:
    // реальная граница доступа — правила RTDB (database.rules.json).
    const CONFIG = Object.freeze({
        firebase: {
            apiKey: "AIzaSyDdey6ZroD4KsiPiD2dnVfQe3I3OW3MPV8",
            authDomain: "max-chat-f9319.firebaseapp.com",
            databaseURL: "https://max-chat-f9319-default-rtdb.europe-west1.firebasedatabase.app",
            projectId: "max-chat-f9319",
            storageBucket: "max-chat-f9319.firebasestorage.app",
            messagingSenderId: "1013158224179",
            appId: "1:1013158224179:web:c4a052ca2e86034de59e46"
        },
        cloudinary: { cloudName: 'qik0zmv8', uploadPreset: 'collaps_chat' },
        yandex: {
            clientId: '6b6156b1e0f443f2b34d71a67cf205e8',
            redirectUri: ''
        },
        mvtid: {
            url: 'https://mvtid.ru/',
            clientId: 'mvtid_16db6460ec813379',
            expectedOrigin: 'https://mvtid.ru'
        },
        defaultAvatar: 'https://ui-avatars.com/api/?name=User&background=2b5278&color=fff&size=256',
        maxFileSize: 100 * 1024 * 1024,
        maxMsgLen: 4096,
        banCheckInterval: 10000,
        stateTtl: 600000,
        mvtidMaxAuthAge: 300000,
        // Соль для детерминированного вывода пароля OAuth-аккаунтов.
        // Не секрет (код клиентский): временная мера до переноса обмена
        // токенов в Cloud Functions. См. SECURITY.md.
        oauthSalt: 'c0llaps-ch@t-0auth-v2-9f3a71d5'
    });

    // ── STATE ───────────────────────────────────────────────
    let S = {
        currentUser: null, currentUserId: null,
        currentChat: null, currentChatId: null,
        allUsers: {}, myChats: {}, allStories: {}, announcements: {},
        activeTab: 'chats', unreadCounts: {}, notificationsEnabled: true,
        messagesUnsub: null, chatsUnsub: null, chatIndexUnsub: null,
        chatUnsubs: {}, storyUnsubs: {}, annUnsub: null,
        viewedUserId: null, isSending: false, storyTimer: null,
        mvtidPopup: null, mvtidDone: false, mvtidWatchdog: null,
        yandexState: null
    };

    firebase.initializeApp(CONFIG.firebase);
    const db = firebase.database(), auth = firebase.auth();

    // ── LOCALIZATION ────────────────────────────────────────
    const LANG = {
        ru: {
            authSubtitle:'Безопасный мессенджер',yandexBtnText:'Войти через Яндекс ID',
            mvtidBtnText:'Войти через MVTID',
            dividerText:'или по email',loginBtnText:'Войти',registerLinkText:'Создать аккаунт',
            registerBtnText:'Создать аккаунт',loginLinkText:'Войти',
            ageLabel:'Мне <strong>13 лет или больше</strong>',
            privacyLabel:'Принимаю <a href="privacy.html" target="_blank">Политику конфиденциальности</a>',
            privacyLinkText:'Политика конфиденциальности',mirrorsLinkText:'Не работает?',
            tabChats:'Чаты',tabChannels:'Каналы',tabGroups:'Группы',
            channelLockedText:'Только админы могут писать в этот канал',
            mainPrivacyLink:'Политика конфиденциальности',profileTitle:'Профиль',
            actChat:'Чат',actSound:'Звук',actMore:'Ещё',deleteAccountText:'Удалить аккаунт',
            settingsTitle:'Настройки',setEditProfile:'Редактировать профиль',
            setPrivacy:'Настройки приватности',setCreateChannel:'Создать канал',
            setCreateGroup:'Создать группу',setDesktop:'ПК клиент',setLanguage:'Язык',
            setAnnouncements:'Объявления',setSupport:'Поддержка',setDelete:'Удалить аккаунт',
            searchPlaceholder:'Поиск...',messagePlaceholder:'Сообщение',selectChat:'Выберите чат',
            noChats:'Нет чатов',online:'онлайн',offline:'оффлайн',thisIsYou:'это вы',bot:'бот',
            subscribers:'подписчиков',members:'участников',chatCreated:'Чат создан',
            photo:'Фото',video:'Видео',newMessage:'Новое сообщение',uploading:'Загрузка...',
            sent:'Отправлено!',error:'Ошибка',fillFields:'Заполните поля',
            passwordMin6:'Пароль минимум 6 символов',emailTaken:'Email занят',
            invalidCredentials:'Неверные данные',accountBanned:'Аккаунт забанен',
            renamed:'Переименовано!',adminAdded:'Админ добавлен!',memberAdded:'Участник добавлен!',
            avatarUpdated:'Аватар обновлён!',profileUpdated:'Профиль обновлён!',
            privacySaved:'Приватность сохранена!',notificationsON:'Уведомления ВКЛ',
            notificationsOFF:'Уведомления ВЫКЛ',joined:'Присоединились!',
            userNotFound:'Пользователь не найден',cannotPost:'Нельзя отправить',
            tooLarge:'Слишком большой',max100MB:'Макс 100 МБ',imagesOnly:'Только изображения/видео',
            supportContact:'Свяжитесь с нами:\n\ncollapschat@bk.ru',
            deleteConfirm:'Это действие нельзя отменить!',deleteTitle:'Удалить аккаунт',
            close:'Закрыть',save:'Сохранить',cancel:'Отмена',create:'Создать',
            delete:'Удалить',join:'Присоединиться',message:'Сообщение',
            loadHistory:'Моя история',noStories:'Нет историй',published:'Опубликовано!',
            hours24:'24 часа',nothingFound:'Ничего не найдено',publicChannel:'Публичный канал',
            publicGroup:'Публичная группа',languageChanged:'Язык изменён',
            languageTitle:'Выбере язык',russian:'🇷🇺 Русский',english:'🇬 English',
            created:'Создано',yandexLoginOk:'Вход через Яндекс выполнен!',
            yandexError:'Ошибка входа через Яндекс',
            mvtidLoginOk:'Вход через MVTID выполнен!',
            mvtidError:'Ошибка входа через MVTID',
            mvtidPopupBlocked:'Разрешите всплывающие окна',
            mvtidAuthDenied:'Авторизация отклонена',
            mvtidNoEvent:'MVTID: окно закрылось без ответа',
            mvtidCheckDomain:'Проверь домен и HTTPS в панели mvtid.ru/apps — он должен совпадать с адресом сайта'
        },
        en: {
            authSubtitle:'Secure messenger',yandexBtnText:'Sign in with Yandex ID',
            mvtidBtnText:'Sign in with MVTID',
            dividerText:'or email',loginBtnText:'Sign In',registerLinkText:'Create account',
            registerBtnText:'Create Account',loginLinkText:'Sign In',
            ageLabel:'I am <strong>13 years or older</strong>',
            privacyLabel:'I accept <a href="privacy.html" target="_blank">Privacy Policy</a>',
            privacyLinkText:'Privacy Policy',mirrorsLinkText:'Not working?',
            tabChats:'Chats',tabChannels:'Channels',tabGroups:'Groups',
            channelLockedText:'Only admins can post in this channel',
            mainPrivacyLink:'Privacy Policy',profileTitle:'Profile',
            actChat:'Chat',actSound:'Sound',actMore:'More',deleteAccountText:'Delete Account',
            settingsTitle:'Settings',setEditProfile:'Edit Profile',
            setPrivacy:'Privacy Settings',setCreateChannel:'Create Channel',
            setCreateGroup:'Create Group',setDesktop:'PC Client',setLanguage:'Language',
            setAnnouncements:'Announcements',setSupport:'Support',setDelete:'Delete Account',
            searchPlaceholder:'Search...',messagePlaceholder:'Message',selectChat:'Select chat',
            noChats:'No chats',online:'online',offline:'offline',thisIsYou:'this is you',bot:'bot',
            subscribers:'subscribers',members:'members',chatCreated:'Chat created',
            photo:'Photo',video:'Video',newMessage:'New message',uploading:'Uploading...',
            sent:'Sent!',error:'Error',fillFields:'Fill all fields',
            passwordMin6:'Password min 6 characters',emailTaken:'Email already in use',
            invalidCredentials:'Invalid credentials',accountBanned:'Account banned',
            renamed:'Renamed!',adminAdded:'Admin added!',memberAdded:'Member added!',
            avatarUpdated:'Avatar updated!',profileUpdated:'Profile updated!',
            privacySaved:'Privacy saved!',notificationsON:'Notifications ON',
            notificationsOFF:'Notifications OFF',joined:'Joined!',
            userNotFound:'User not found',cannotPost:'Cannot post',
            tooLarge:'Too large',max100MB:'Max 100 MB',imagesOnly:'Images/videos only',
            supportContact:'Contact us:\n\ncollapschat@bk.ru',
            deleteConfirm:'This cannot be undone!',deleteTitle:'Delete Account',
            close:'Close',save:'Save',cancel:'Cancel',create:'Create',
            delete:'Delete',join:'Join',message:'Message',
            loadHistory:'My Story',noStories:'No stories',published:'Published!',
            hours24:'24 hours',nothingFound:'Nothing found',publicChannel:'Public Channel',
            publicGroup:'Public Group',languageChanged:'Language changed',
            languageTitle:'Select Language',russian:'🇷🇺 Русский',english:'🇬 English',
            created:'Created',yandexLoginOk:'Signed in with Yandex!',
            yandexError:'Yandex sign-in error',
            mvtidLoginOk:'Signed in with MVTID!',
            mvtidError:'MVTID sign-in error',
            mvtidPopupBlocked:'Please allow popups',
            mvtidAuthDenied:'Authentication denied',
            mvtidNoEvent:'MVTID: popup closed without response',
            mvtidCheckDomain:'Check domain & HTTPS in mvtid.ru/apps panel — it must match this site'
        }
    };

    let curLang = localStorage.getItem('collaps_lang') || 'ru';
    function t(k){ return LANG[curLang]?.[k] || LANG.ru[k] || k; }

    function applyLang(){
        const m={
            'auth-subtitle':'authSubtitle','yandex-btn-text':'yandexBtnText',
            'mvtid-btn-text':'mvtidBtnText','divider-text':'dividerText','login-btn-text':'loginBtnText',
            'register-link-text':'registerLinkText','register-btn-text':'registerBtnText',
            'login-link-text':'loginLinkText','privacy-link-text':'privacyLinkText',
            'mirrors-link-text':'mirrorsLinkText','tab-chats':'tabChats',
            'tab-channels':'tabChannels','tab-groups':'tabGroups',
            'channel-locked-text':'channelLockedText','main-privacy-link':'mainPrivacyLink',
            'profile-title':'profileTitle','act-chat':'actChat','act-sound':'actSound',
            'act-more':'actMore','delete-account-text':'deleteAccountText',
            'settings-title':'settingsTitle','set-edit-profile':'setEditProfile',
            'set-privacy':'setPrivacy','set-create-channel':'setCreateChannel',
            'set-create-group':'setCreateGroup','set-desktop':'setDesktop',
            'set-language':'setLanguage','set-announcements':'setAnnouncements',
            'set-support':'setSupport','set-delete':'setDelete'
        };
        Object.entries(m).forEach(([id,k])=>{const e=document.getElementById(id);if(e)e.textContent=t(k);});
        const al=document.getElementById('age-label');if(al)al.innerHTML=t('ageLabel');
        const pl=document.getElementById('privacy-label');if(pl)pl.innerHTML=t('privacyLabel');
        const si=document.getElementById('search-input');if(si)si.placeholder=t('searchPlaceholder');
        const mi=document.getElementById('message-input');if(mi)mi.placeholder=t('messagePlaceholder');
        const lv=document.getElementById('set-language-value');
        if(lv)lv.textContent=curLang==='ru'?'🇷 Русский':'🇧 English';
    }

    function changeLang(l){
        curLang=l;localStorage.setItem('collaps_lang',l);applyLang();
        nt(t('languageChanged'),'','success');
        setTimeout(()=>{renderChats();if(S.currentChat)openChat(S.currentChat);},400);
    }

    // ── SECURITY UTILS ──────────────────────────────────────
    function eh(s){
        if(!s)return'';
        return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'})[m]);
    }
    function safeUrl(u){return typeof u==='string'&&/^https:\/\/[^\s"'<>\\]+$/i.test(u)?u:null;}
    function safeLink(u){return safeUrl(u)||'#';}
    function safeBg(el,url){
        if(!el)return;
        const u=safeUrl(url)||CONFIG.defaultAvatar;
        el.style.backgroundImage='url("'+u.replace(/["\\()\s]/g,'')+'")';
    }
    // В публичный профиль попадают только поля, нужные другим пользователям.
    // Email, идентификаторы OAuth и токены ботов сюда НЕ пишутся никогда.
    const PUBLIC_PROFILE_KEYS=['id','username','usernameLower','searchUsername','bio','avatar',
        'online','lastSeen','isBot','botType','botDefault','ownerId','grant','checkReal',
        'special','rustore','ban','privacySettings','createdAt'];
    function publicFields(rec){
        const o={};
        for(const k of PUBLIC_PROFILE_KEYS){if(rec[k]!==undefined&&rec[k]!==null)o[k]=rec[k];}
        return o;
    }
    // Своё обновление: пишем в приватный users/ и зеркалим публичные поля в profiles/
    async function updSelf(obj){
        const uid=S.currentUserId;if(!uid)return;
        await db.ref('users/'+uid).update(obj);
        const pub=publicFields(obj);
        if(Object.keys(pub).length)await db.ref('profiles/'+uid).update(pub).catch(()=>{});
    }
    async function writeProfile(uid,rec){
        const p=publicFields(rec);p.id=uid;
        if(p.username)p.usernameLower=String(p.username).toLowerCase();
        return db.ref('profiles/'+uid).set(p);
    }
    async function loadUser(uid){
        if(!uid)return null;
        if(S.allUsers[uid])return S.allUsers[uid];
        try{
            let s=await db.ref('profiles/'+uid).get();
            if(!s.exists())s=await db.ref('users/'+uid).get(); // совместимость со старыми данными
            if(s.exists()){const u=s.val();S.allUsers[uid]=u;return u;}
        }catch(e){console.warn('[user] load failed',uid,e);}
        return null;
    }
    function messagesRef(cid){
        const c=S.myChats[cid]||S.currentChat;
        return db.ref(c&&c.msgRoot==='messages'?'messages/'+cid:'chats/'+cid+'/messages');
    }
    async function markChatIndex(cid,uid){
        if(!cid||!uid)return;
        try{await db.ref('chatIndex/'+uid+'/'+cid).set(true);}catch(e){console.warn('[chatIndex]',e);}
    }
    async function hmacHex(secret,msg){
        try{
            const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),
                {name:'HMAC',hash:'SHA-256'},false,['sign']);
            const buf=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(msg));
            return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
        }catch(e){
            // Fallback только для не-HTTPS окружений; на HTTPS используется HMAC-SHA256.
            let h1=0x811c9dc5,h2=0x9e3779b9;
            const str=secret+'|'+msg;
            for(let i=0;i<str.length;i++){h1=Math.imul(h1^str.charCodeAt(i),0x01000193);h2=Math.imul(h2+h1,0x85ebca6b);}
            return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0');
        }
    }
    async function oauthPass(provider,id){return 'cc_'+await hmacHex(CONFIG.oauthSalt,provider+':'+String(id));}
    function randNonce(){
        const a=new Uint8Array(16);crypto.getRandomValues(a);
        return Array.from(a).map(b=>b.toString(16).padStart(2,'0')).join('');
    }
    function fmtTime(ts){
        if(!ts)return'';const d=new Date(ts),n=new Date();
        return d.toDateString()===n.toDateString()
            ?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
            :d.toLocaleDateString([],{day:'2-digit',month:'2-digit'});
    }
    function badges(u){
        if(!u)return'';let b='';
        if(u.isBot)b+='<span class="badge badge-bot-label"></span>';
        if(u.grant)b+='<span class="badge-round badge-grant"></span>';
        if(u.checkReal)b+='<span class="badge-round badge-isreal"></span>';
        if(u.special)b+='<span class="badge badge-zoro"></span>';
        if(u.rustore)b+='<span class="badge badge-rustore"></span>';
        if(u.ban)b+='<span class="badge badge-banned"></span>';
        return b;
    }
    function contactIds(){
        const s=new Set();
        Object.values(S.myChats).forEach(c=>{
            if(c.type==='private'&&c.participants?.[S.currentUserId])
                Object.keys(c.participants).forEach(id=>{if(id!==S.currentUserId)s.add(id);});
        });
        return s;
    }
    function isAdm(){
        if(!S.currentChat||!S.currentUserId)return false;
        if(S.currentChat.chatType==='channel'||S.currentChat.chatType==='group')
            return S.currentChat.admins?.[S.currentUserId]||S.currentChat.createdBy===S.currentUserId;
        return true;
    }

    // ── NOTIFICATIONS & MODALS ──────────────────────────────
    function nt(title,text='',type='info'){
        const c=document.getElementById('notification-container');if(!c)return;
        const icons={error:'error',success:'check_circle',info:'info',warning:'warning'};
        const n=document.createElement('div');n.className='notification '+type;
        n.innerHTML='<span class="material-symbols-rounded">'+(icons[type]||icons.info)+'</span><div><div style="font-weight:600;font-size:14px">'+eh(title)+'</div>'+(text?'<div style="font-size:12px;color:var(--gray)">'+eh(text)+'</div>':'')+'</div>';
        c.appendChild(n);requestAnimationFrame(()=>n.classList.add('show'));
        setTimeout(()=>{n.classList.remove('show');setTimeout(()=>n.remove(),300);},6000);
    }
    function sm({title,content,confirmText='OK',cancelText='Cancel',onConfirm,onCancel,customHtml}){
        const mc=document.getElementById('modal-content');
        mc.innerHTML='<div class="modal-header"><h3>'+eh(title)+'</h3><button class="modal-close" id="mc-x"><span class="material-symbols-rounded">close</span></button></div><div class="modal-body">'+(customHtml||'<div style="color:var(--gray);font-size:15px">'+eh(content)+'</div>')+'</div><div class="modal-footer">'+(cancelText?'<button class="modal-btn cancel" id="mc-c">'+eh(cancelText)+'</button>':'')+'<button class="modal-btn confirm" id="mc-ok">'+eh(confirmText)+'</button></div>';
        document.getElementById('modal-overlay').classList.remove('hidden');
        const cl=()=>{document.getElementById('modal-overlay').classList.add('hidden');if(onCancel)onCancel();};
        document.getElementById('mc-x').onclick=cl;
        if(cancelText)document.getElementById('mc-c').onclick=cl;
        document.getElementById('mc-ok').onclick=()=>{document.getElementById('modal-overlay').classList.add('hidden');if(onConfirm)onConfirm();};
    }

    // ── CLOUDINARY ──────────────────────────────────────────
    async function uploadFile(file){
        const fd=new FormData();fd.append('file',file);fd.append('upload_preset',CONFIG.cloudinary.uploadPreset);
        const r=await fetch('https://api.cloudinary.com/v1_1/'+CONFIG.cloudinary.cloudName+'/auto/upload',{method:'POST',body:fd});
        if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.error?.message||'Upload failed');}
        return r.json();
    }
    async function sendMedia(file){
        if(!S.currentChatId){nt(t('selectChat'),'','error');return;}
        if(S.currentChat?.chatType==='channel'&&!isAdm()){nt(t('cannotPost'),'','error');return;}
        try{
            nt(t('uploading'),'','info');const r=await uploadFile(file);
            const msg={type:r.resource_type==='video'?'video':'image',url:r.secure_url,publicId:r.public_id,senderId:S.currentUserId,senderName:S.currentUser?.username||'User',timestamp:Date.now()};
            await db.ref('chats/'+S.currentChatId+'/messages').push(msg);
            await db.ref('chats/'+S.currentChatId).update({lastMessage:r.resource_type==='video'?t('video'):t('photo'),lastMessageTime:Date.now()});
            nt(t('sent'),'','success');
        }catch(e){nt(t('error'),e.message,'error');}
    }

    // ── OAUTH (state + HMAC-пароли + миграция старых аккаунтов) ─
    async function oauthSignIn(email,newPass,legacyPass){
        try{ return await auth.signInWithEmailAndPassword(email,newPass); }
        catch(e){
            if(legacyPass&&(e.code==='auth/wrong-password'||e.code==='auth/invalid-credential')){
                const r=await auth.signInWithEmailAndPassword(email,legacyPass);
                await r.user.updatePassword(newPass).catch(()=>{}); // одноразовая миграция
                return r;
            }
            throw e;
        }
    }
    function yandexLogin(){
        const st=randNonce();
        sessionStorage.setItem('collaps_ya_state',st);
        let url='https://oauth.yandex.ru/authorize?response_type=token&client_id='+
            encodeURIComponent(CONFIG.yandex.clientId)+'&state='+encodeURIComponent(st);
        if(CONFIG.yandex.redirectUri)url+='&redirect_uri='+encodeURIComponent(CONFIG.yandex.redirectUri);
        window.location.href=url;
    }

    function checkYandexCallback(){
        const hash=window.location.hash.substring(1);
        if(!hash)return false;
        const params=new URLSearchParams(hash);
        const token=params.get('access_token');
        if(!token)return false;
        const expected=sessionStorage.getItem('collaps_ya_state');
        sessionStorage.removeItem('collaps_ya_state');
        // state защищает от подмены OAuth-ответа (CSRF)
        if(!expected||params.get('state')!==expected){
            nt(t('yandexError'),'invalid OAuth state','error');
            window.history.replaceState({},document.title,window.location.pathname);
            return true;
        }
        window.history.replaceState({},document.title,window.location.pathname);
        fetch('https://login.yandex.ru/info?format=json&oauth_token='+encodeURIComponent(token))
            .then(r=>{if(!r.ok)throw new Error('Yandex info HTTP '+r.status);return r.json();})
            .then(async(info)=>{
                if(!info.id){nt(t('yandexError'),'','error');return;}
                const yandexEmail=(info.default_email||info.login+'@yandex.ru').toLowerCase();
                const yandexName=info.display_name||info.real_name||info.login||'Yandex User';
                const yandexAvatar=safeUrl(info.default_avatar_id
                    ?'https://avatars.yandex.net/get-yapic/'+info.default_avatar_id+'/islands-200'
                    :null)||CONFIG.defaultAvatar;
                const pass=await oauthPass('yandex',info.id);
                const legacy='yandex_'+info.id+'_pass';
                try{
                    await oauthSignIn(yandexEmail,pass,legacy);
                    nt(t('yandexLoginOk'),'','success');
                }catch(e){
                    if(e.code==='auth/user-not-found'||e.code==='auth/invalid-credential'){
                        try{
                            const r=await auth.createUserWithEmailAndPassword(yandexEmail,pass);
                            const uid=r.user.uid;
                            const rec={
                                id:uid,username:yandexName,
                                searchUsername:yandexEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g,'')+'_'+Math.floor(Math.random()*1000),
                                email:yandexEmail,yandexId:String(info.id),
                                grant:false,checkReal:false,special:false,ban:false,
                                bio:'Привет!',avatar:yandexAvatar,
                                privacySettings:{inviteMe:'everyone',findMe:'everyone'},
                                createdAt:Date.now(),lastSeen:Date.now(),online:true
                            };
                            await db.ref('users/'+uid).set(rec);
                            await writeProfile(uid,rec);
                            await r.user.updateProfile({displayName:yandexName,photoURL:yandexAvatar});
                            nt(t('yandexLoginOk'),'','success');
                        }catch(e2){
                            if(e2.code==='auth/email-already-in-use')nt(t('yandexError'),t('emailTaken'),'error');
                            else nt(t('yandexError'),e2.message,'error');
                        }
                    }else nt(t('yandexError'),e.message,'error');
                }
            })
            .catch(e=>{nt(t('yandexError'),e.message,'error');});
        return true;
    }

    // ── MVTID OAUTH ─────────────────────────────────────────
    function mvtidLogin(){
        const w=460,h=620,left=(screen.width-w)/2,top=(screen.height-h)/2;
        S.mvtidDone=false;
        S.mvtidPopup=window.open(
            CONFIG.mvtid.url+"?client_id="+encodeURIComponent(CONFIG.mvtid.clientId),
            "mvtid_auth","width="+w+",height="+h+",left="+left+",top="+top
        );
        if(!S.mvtidPopup){nt(t('mvtidPopupBlocked'),'','error');return;}
        startMvtidWatchdog();
    }

    function startMvtidWatchdog(){
        if(S.mvtidWatchdog)clearInterval(S.mvtidWatchdog);
        const t0=Date.now();
        S.mvtidWatchdog=setInterval(()=>{
            if(!S.mvtidPopup){clearInterval(S.mvtidWatchdog);S.mvtidWatchdog=null;return;}
            if(S.mvtidPopup.closed){
                clearInterval(S.mvtidWatchdog);S.mvtidWatchdog=null;S.mvtidPopup=null;
                if(!S.mvtidDone&&Date.now()-t0>2000){
                    nt(t('mvtidNoEvent'),t('mvtidCheckDomain'),'warning');
                }
            }
        },500);
    }

    async function handleMvtidAuth(data){
        S.mvtidDone=true;
        if(S.mvtidWatchdog){clearInterval(S.mvtidWatchdog);S.mvtidWatchdog=null;}
        if(S.mvtidPopup&&!S.mvtidPopup.closed)S.mvtidPopup.close();

        // Свежесть токена: отсекаем повторно отправленные/устаревшие payload
        if(data.authTime){
            let at=Number(data.authTime);
            if(at<1e12)at*=1000;
            if(Date.now()-at>CONFIG.mvtidMaxAuthAge){nt(t('mvtidError'),'expired auth event','error');return;}
        }
        const uid=data&&(data.uid||data.userId||data.id);
        if(!uid){nt(t('mvtidError'),'no uid in payload','error');return;}

        const realEmail=String(data.email||'').toLowerCase();
        const authEmail=realEmail||('mvtid_'+uid+'@mvtid.local');
        const name=String(data.name||data.fullName||authEmail.split('@')[0]).slice(0,64);
        const pass=await oauthPass('mvtid',uid);
        const legacy='mvtid_'+uid+'_pass';

        try{
            const idx=await db.ref('mvtidIndex/'+String(uid)).get();
            let rec=idx.exists()?await loadUser(idx.val()):null;
            if(!rec){
                const snap=await db.ref('users').orderByChild('mvtidId').equalTo(String(uid)).limitToFirst(1).get();
                if(snap.exists())rec=Object.values(snap.val())[0];
            }
            if(rec){
                const email=(rec.email||authEmail);
                let r;
                try{ r=await oauthSignIn(email,pass,legacy); }
                catch(e1){ r=await oauthSignIn(authEmail,pass,legacy); }
                if(rec.email!==realEmail&&realEmail){
                    await db.ref('users/'+rec.id).update({email:realEmail}).catch(()=>{});
                }
                if(!idx.exists())await db.ref('mvtidIndex/'+String(uid)).set(rec.id).catch(()=>{});
            }else{
                try{
                    const r=await auth.createUserWithEmailAndPassword(authEmail,pass);
                    const uidF=r.user.uid;
                    const nrec={
                        id:uidF,username:name,
                        searchUsername:(realEmail?realEmail.split('@')[0]:'mvtid_'+String(uid).slice(-6)).replace(/[^a-zA-Z0-9_]/g,'')+'_'+Math.floor(Math.random()*1000),
                        email:realEmail,mvtidId:String(uid),
                        grant:false,checkReal:false,special:false,ban:false,
                        bio:'Привет!',avatar:CONFIG.defaultAvatar,
                        privacySettings:{inviteMe:'everyone',findMe:'everyone'},
                        createdAt:Date.now(),lastSeen:Date.now(),online:true
                    };
                    await db.ref('users/'+uidF).set(nrec);
                    await writeProfile(uidF,nrec);
                    await db.ref('mvtidIndex/'+String(uid)).set(uidF);
                    await r.user.updateProfile({displayName:name});
                }catch(e){
                    if(e.code==='auth/email-already-in-use'){
                        await oauthSignIn(authEmail,pass,legacy);
                    }else throw e;
                }
            }
            nt(t('mvtidLoginOk'),'','success');
        }catch(e){
            nt(t('mvtidError'),e.message||'','error');
            console.error('[MVTID] login failed',e.code||e.message);
        }
    }

    function handleMvtidDenied(){
        S.mvtidDone=true;
        if(S.mvtidWatchdog){clearInterval(S.mvtidWatchdog);S.mvtidWatchdog=null;}
        if(S.mvtidPopup&&!S.mvtidPopup.closed)S.mvtidPopup.close();
        nt(t('mvtidAuthDenied'),'','warning');
    }

    // Приём postMessage строго от открытого попапа и ожидаемого origin
    window.addEventListener("message",(e)=>{
        if(e.origin!==CONFIG.mvtid.expectedOrigin)return;
        if(!S.mvtidPopup||e.source!==S.mvtidPopup)return;
        let d=e.data;
        if(typeof d==='string'){try{d=JSON.parse(d);}catch(_){return;}}
        if(!d||typeof d!=='object')return;
        const cid=d.clientId||d.client_id;
        if(cid&&cid!==CONFIG.mvtid.clientId)return;
        if(d.type==="mvtid:auth-denied"||d.type==="auth-denied"){handleMvtidDenied();return;}
        if(d.type==="mvtid:auth"||(d.uid&&(d.type===undefined||d.type==='auth'))){handleMvtidAuth(d);return;}
    });
    document.addEventListener("mvtid:auth",(e)=>{if(e.detail&&e.detail.clientId===CONFIG.mvtid.clientId)handleMvtidAuth(e.detail);});

    // ── ANNOUNCEMENTS ───────────────────────────────────────
    function loadAnn(){
        if(S.annUnsub)S.annUnsub();
        const ref=db.ref('announcements');
        ref.on('value',snap=>{S.announcements=snap.val()||{};renderAnn();});
        S.annUnsub=()=>ref.off('value');
    }
    function renderAnn(){
        const c=document.getElementById('announcements-container');if(!c)return;
        const now=Date.now();
        const act=Object.values(S.announcements).filter(a=>a.expiresAt>now).sort((a,b)=>(b.priority||0)-(a.priority||0));
        if(!act.length){c.style.display='none';return;}
        c.style.display='block';const f=document.createDocumentFragment();
        act.forEach(a=>{
            const d=document.createElement('div');d.className='announcement-item';
            d.style.borderLeftColor=a.color||'var(--accent)';
            d.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span>'+eh(a.icon||'📢')+'</span><span style="font-weight:600;font-size:13px">'+eh(a.title||'')+'</span></div><div style="font-size:12px;color:var(--gray)">'+eh(a.text||'')+'</div><div style="font-size:10px;color:var(--gray);margin-top:4px;text-align:right">Until '+new Date(a.expiresAt).toLocaleString()+'</div>';
            if(a.actionUrl){d.style.cursor='pointer';d.addEventListener('click',()=>window.open(a.actionUrl,'_blank'));}
            f.appendChild(d);
        });
        c.innerHTML='';c.appendChild(f);
    }

    // ── STORIES ─────────────────────────────────────────────
    function loadStories(){
        if(S.storiesUnsub)S.storiesUnsub();
        const ref=db.ref('stories');
        ref.on('value',snap=>{S.allStories=snap.val()||{};renderStories();});
        S.storiesUnsub=()=>ref.off('value');
    }
    function renderStories(){
        const c=document.getElementById('stories-container');if(!c)return;
        const contacts=contactIds();contacts.add(S.currentUserId);
        const f=document.createDocumentFragment();
        const my=document.createElement('div');my.className='story-item';my.id='my-story-item';
        my.innerHTML='<div class="story-avatar my-story"></div><div class="story-name">'+t('loadHistory')+'</div>';
        safeBg(my.querySelector('.story-avatar'),S.currentUser?.avatar);
        my.addEventListener('click',()=>{
            const inp=document.createElement('input');inp.type='file';inp.accept='image/*,video/*';
            inp.onchange=async(e)=>{
                const file=e.target.files[0];if(!file)return;
                try{
                    nt(t('uploading'),'','info');const r=await uploadFile(file);
                    const sid=db.ref('stories').push().key;
                    await db.ref('stories/'+sid).set({id:sid,userId:S.currentUserId,username:S.currentUser.username,url:r.secure_url,type:r.resource_type,createdAt:Date.now(),expiresAt:Date.now()+86400000,viewers:{}});
                    nt(t('published'),t('hours24'),'success');
                }catch(err){nt(t('error'),err.message,'error');}
            };
            inp.click();
        });
        f.appendChild(my);
        const byUser={};
        Object.values(S.allStories).forEach(s=>{
            if(!s.expiresAt||s.expiresAt<Date.now()||!contacts.has(s.userId))return;
            if(!byUser[s.userId])byUser[s.userId]=[];byUser[s.userId].push(s);
        });
        Object.entries(byUser).forEach(([uid,stories])=>{
            const u=S.allUsers[uid];if(!u)return;
            const unseen=stories.some(s=>!s.viewers?.[S.currentUserId]);
            const d=document.createElement('div');d.className='story-item';
            d.innerHTML='<div class="story-avatar '+(unseen?'':'seen')+'"></div><div class="story-name">'+eh(u.username||'')+'</div>';
            safeBg(d.querySelector('.story-avatar'),u.avatar);
            d.addEventListener('click',()=>viewStories(uid,stories));
            f.appendChild(d);
        });
        c.innerHTML='';c.appendChild(f);
    }
    function viewStories(uid,stories){
        const v=document.getElementById('story-viewer'),u=S.allUsers[uid];
        if(!u||!stories.length)return;
        let idx=0;v.classList.add('active');
        safeBg(document.getElementById('story-viewer-avatar'),u.avatar);
        document.getElementById('story-viewer-name').textContent=u.username;
        function show(i){
            if(i>=stories.length){v.classList.remove('active');if(S.storyTimer)clearInterval(S.storyTimer);
                stories.forEach(s=>db.ref('stories/'+s.id+'/viewers/'+S.currentUserId).set(true));return;}
            const s=stories[i];idx=i;
            document.getElementById('story-viewer-time').textContent=fmtTime(s.createdAt);
            document.getElementById('story-progress').innerHTML=stories.map((_,j)=>'<div class="story-progress-bar"><div class="story-progress-fill" id="sp-'+j+'" style="width:'+(j<i?'100%':'0%')+'%"></div></div>').join('');
            const cnt=document.getElementById('story-viewer-content');
            if(S.storyTimer)clearInterval(S.storyTimer);
            if(s.type==='video'){
                cnt.innerHTML='<video src="'+eh(s.url)+'" class="story-viewer-media" autoplay id="sv"></video>';
                const vid=document.getElementById('sv');vid.onended=()=>show(i+1);
                let p=0;const bar=document.getElementById('sp-'+i);
                S.storyTimer=setInterval(()=>{p+=2;if(bar)bar.style.width=Math.min(p,100)+'%';if(p>=100){clearInterval(S.storyTimer);show(i+1);}},100);
            }else{
                cnt.innerHTML='<img src="'+eh(s.url)+'" class="story-viewer-media">';
                let p=0;const bar=document.getElementById('sp-'+i);
                S.storyTimer=setInterval(()=>{p+=2;if(bar)bar.style.width=p+'%';if(p>=100){clearInterval(S.storyTimer);show(i+1);}},100);
            }
        }
        show(0);
        document.getElementById('story-viewer-close').onclick=()=>{
            v.classList.remove('active');if(S.storyTimer)clearInterval(S.storyTimer);
            stories.forEach(s=>db.ref('stories/'+s.id+'/viewers/'+S.currentUserId).set(true));
        };
    }

    // ── USERS ───────────────────────────────────────────────
    function loadUsers(){
        db.ref('users').on('value',snap=>{
            S.allUsers=snap.val()||{};renderChats();renderStories();ensureBots();
        });
    }
    async function ensureBots(){
        const defs=[{su:'echo',un:'Echo Bot',bt:'echo',bio:'I repeat /help'},{su:'helper',un:'Helper',bt:'helper',bio:'Commands /help'}];
        for(const d of defs){
            if(Object.values(S.allUsers).some(u=>u.searchUsername===d.su))continue;
            const id=db.ref('users').push().key;
            await db.ref('users/'+id).set({id:id,username:d.un,searchUsername:d.su,isBot:true,botType:d.bt,ownerId:'system',bio:d.bio,avatar:'https://ui-avatars.com/api/?name='+encodeURIComponent(d.un)+'&background=8e44ad&color=fff&size=256',email:'',grant:false,special:false,ban:false,createdAt:Date.now(),lastSeen:Date.now(),online:true});
        }
    }
    function botReply(bot,text){
        const tx=(text||'').trim(),lo=tx.toLowerCase();
        if(bot.botType==='echo'){if(lo==='/start')return'Hi! Echo Bot\n/help';if(lo==='/help')return'/start\n/help\nAny text → I repeat';return tx?' '+tx:'';}
        if(bot.botType==='helper'){if(lo==='/start')return'Hi! Helper\n/help';if(lo==='/help')return'/time\n/date\n/id\n/ping\n/about';if(lo==='/time')return new Date().toLocaleTimeString();if(lo==='/date')return new Date().toLocaleDateString();if(lo==='/id')return'Your ID: '+(S.currentUserId||'');if(lo==='/ping')return'pong';if(lo==='/about')return'Collaps Chat Helper v1.0';return'Unknown command';}
        return bot.botDefault||'...';
    }
    async function triggerBot(cid,chat,txt){
        if(!chat||chat.type!=='private'||!chat.participants)return;
        const oid=Object.keys(chat.participants).find(id=>id!==S.currentUserId);
        const bot=S.allUsers[oid];if(!bot||!bot.isBot)return;
        setTimeout(async()=>{
            const r=botReply(bot,txt);if(!r)return;
            await db.ref('chats/'+cid+'/messages').push({text:r,senderId:oid,senderName:bot.username,timestamp:Date.now()});
            await db.ref('chats/'+cid).update({lastMessage:r,lastMessageTime:Date.now()});
        },500);
    }

    // ── CHATS ───────────────────────────────────────────────
    function loadMyChats(){
        if(!S.currentUserId)return;
        if(S.chatsUnsub)S.chatsUnsub();
        const ref=db.ref('chats');
        ref.on('value',snap=>{
            const all=snap.val()||{};S.myChats={};
            Object.entries(all).forEach(([id,c])=>{if(c.participants?.[S.currentUserId])S.myChats[id]=c;});
            renderChats();
        });
        S.chatsUnsub=()=>ref.off('value');
    }
    function filteredChats(){
        const list=Object.values(S.myChats);
        if(S.activeTab==='channels')return list.filter(x=>x.chatType==='channel');
        if(S.activeTab==='groups')return list.filter(x=>x.chatType==='group');
        return list.filter(x=>!x.chatType||x.chatType==='private');
    }
    function renderChats(){
        const el=document.getElementById('chats-list');if(!el)return;
        const chats=filteredChats().sort((a,b)=>(b.lastMessageTime||b.createdAt||0)-(a.lastMessageTime||a.createdAt||0));
        if(!chats.length){el.innerHTML='<div style="text-align:center;padding:40px;color:var(--gray)">'+t('noChats')+'</div>';return;}
        const f=document.createDocumentFragment();
        chats.forEach(chat=>{
            const d=document.createElement('div');d.className='chat-item';
            let name='Chat',avatar=CONFIG.defaultAvatar,online=false,bdg='',typeB='';
            if(chat.chatType==='channel'){name=chat.name||'Channel';typeB='<span class="chat-type-badge chat-type-channel">CH</span>';}
            else if(chat.chatType==='group'){name=chat.name||'Group';typeB='<span class="chat-type-badge chat-type-group">GR</span>';}
            else if(chat.type==='private'&&chat.participants){
                const oid=Object.keys(chat.participants).find(id=>id!==S.currentUserId);
                const ou=S.allUsers[oid];
                if(ou){name=ou.username;avatar=ou.avatar||CONFIG.defaultAvatar;online=ou.online||false;bdg=badges(ou);}
            }
            const time=fmtTime(chat.lastMessageTime||chat.createdAt);
            const un=S.unreadCounts[chat.id]||0;
            const unH=un>0?'<span style="background:var(--accent);color:#fff;border-radius:12px;padding:2px 8px;font-size:11px;font-weight:700">'+un+'</span>':'';
            d.innerHTML='<div style="position:relative;margin-right:12px"><div class="avatar-img"></div>'+(online?'<div class="online-dot"></div>':'')+'</div><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between"><div style="font-weight:600;font-size:15px;display:flex;align-items:center;gap:4px;overflow:hidden"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+eh(name)+'</span> '+typeB+' '+bdg+'</div><span style="font-size:12px;color:var(--gray);flex-shrink:0;margin-left:8px">'+time+'</span></div><div style="display:flex;justify-content:space-between;margin-top:4px"><span style="font-size:14px;color:var(--gray);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+eh(chat.lastMessage||'')+'</span>'+unH+'</div></div>';
            safeBg(d.querySelector('.avatar-img'),avatar);
            d.addEventListener('click',()=>openChat(chat));
            f.appendChild(d);
        });
        el.innerHTML='';el.appendChild(f);
    }

    // ── SEARCH ──────────────────────────────────────────────
    async function doSearch(q){
        if(!q){document.getElementById('search-results-container').classList.remove('active');document.getElementById('chats-list-container').classList.remove('hidden');return;}
        const lq=q.toLowerCase().replace(/^@/,''),res=[];
        Object.entries(S.allUsers).forEach(([uid,u])=>{
            if(!u||uid===S.currentUserId)return;
            const fm=u.privacySettings?.findMe||'everyone';
            if(fm==='nobody')return;if(fm==='username'&&!lq.startsWith('@'))return;
            const nm=(u.username||'').toLowerCase(),un=(u.searchUsername||'').toLowerCase();
            if(nm.includes(lq)||un.includes(lq))res.push({type:'user',user:u,userId:uid,score:un===lq?0:1});
        });
        try{
            const snap=await db.ref('chats').get();const all=snap.val()||{};
            Object.entries(all).forEach(([cid,c])=>{
                if(!c.name||c.type==='private'||c.participants?.[S.currentUserId])return;
                if(c.privacy&&c.privacy!=='public')return;
                const cn=(c.name||'').toLowerCase(),cu=(c.username||'').toLowerCase();
                if(cn.includes(lq)||cu.includes(lq))res.push({type:'pub',chat:c,chatId:cid,score:cu===lq?0:1});
            });
        }catch(e){}
        res.sort((a,b)=>a.score-b.score);
        const rl=document.getElementById('search-results-list');
        if(!res.length){rl.innerHTML='<div style="text-align:center;padding:20px;color:var(--gray)">'+t('nothingFound')+'</div>';}
        else{
            const f=document.createDocumentFragment();
            res.forEach(r=>{
                const d=document.createElement('div');d.className='search-result-item';
                if(r.type==='user'){
                    d.innerHTML='<div class="avatar-img" style="width:48px;height:48px;margin-right:12px"></div><div style="flex:1"><div style="font-weight:600;font-size:15px">'+eh(r.user.username)+' '+badges(r.user)+'</div><div style="font-size:12px;color:var(--gray)">@'+eh(r.user.searchUsername||'')+'</div></div><button style="padding:8px 16px;background:var(--accent);border:none;border-radius:20px;color:#fff;font-size:13px;cursor:pointer">'+t('message')+'</button>';
                    safeBg(d.querySelector('.avatar-img'),r.user.avatar);
                    d.querySelector('button').addEventListener('click',e=>{e.stopPropagation();startChat(r.userId);});
                    d.addEventListener('click',()=>openProfile(r.userId));
                }else{
                    const isCh=r.chat.chatType==='channel';
                    d.innerHTML='<div class="avatar-img" style="width:48px;height:48px;margin-right:12px"></div><div style="flex:1"><div style="font-weight:600;font-size:15px">'+eh(r.chat.name)+'</div><div style="font-size:12px;color:var(--gray)">'+(r.chat.username?'@'+eh(r.chat.username):isCh?t('publicChannel'):t('publicGroup'))+'</div></div><button style="padding:8px 16px;background:var(--green);border:none;border-radius:20px;color:#fff;font-size:13px;cursor:pointer">'+t('join')+'</button>';
                    safeBg(d.querySelector('.avatar-img'),r.chat.avatar);
                    d.querySelector('button').addEventListener('click',async e=>{e.stopPropagation();await joinChat(r.chatId,r.chat.chatType);});
                }
                f.appendChild(d);
            });
            rl.innerHTML='';rl.appendChild(f);
        }
        document.getElementById('search-results-container').classList.add('active');
        document.getElementById('chats-list-container').classList.add('hidden');
    }
    async function joinChat(cid,ct){
        if(!S.currentUserId)return;
        try{
            await db.ref('chats/'+cid+'/participants/'+S.currentUserId).set(true);
            if(ct==='channel'){const cnt=(await db.ref('chats/'+cid+'/subscriberCount').get()).val()||0;await db.ref('chats/'+cid).update({subscriberCount:cnt+1});}
            nt(t('joined'),'','success');
            document.getElementById('search-input').value='';
            document.getElementById('search-results-container').classList.remove('active');
            document.getElementById('chats-list-container').classList.remove('hidden');
        }catch(e){nt(t('error'),'','error');}
    }

    // ── CHAT OPERATIONS ─────────────────────────────────────
    async function createCG(type){
        sm({title:t('create')+' '+type,customHtml:'<label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Name</label><input class="modal-input" id="cr-n"><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Username</label><input class="modal-input" id="cr-u" placeholder="@username"><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Description</label><input class="modal-input" id="cr-d"><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Privacy</label><select class="modal-input" id="cr-p"><option value="public">Public</option><option value="private">Private</option></select>',confirmText:t('create'),onConfirm:async()=>{
            const n=document.getElementById('cr-n')?.value?.trim();
            const un=(document.getElementById('cr-u')?.value?.trim()||'').replace(/^@/,'').toLowerCase();
            if(!n){nt(t('fillFields'),'','error');return;}
            if(un&&!/^[a-zA-Z0-9_]+$/.test(un)){nt('Username: a-z, 0-9, _','','error');return;}
            if(un&&Object.values(S.myChats).some(c=>c.username===un)){nt('@'+un+' taken','','error');return;}
            const cid=db.ref('chats').push().key;
            await db.ref('chats/'+cid).set({id:cid,chatType:type,type:'group',name:n,username:un||null,description:document.getElementById('cr-d')?.value?.trim()||'',privacy:document.getElementById('cr-p')?.value||'public',avatar:CONFIG.defaultAvatar,createdAt:Date.now(),lastMessage:type+' created',lastMessageTime:Date.now(),createdBy:S.currentUserId,participants:{[S.currentUserId]:true},admins:{[S.currentUserId]:true},subscriberCount:1});
            nt(t('created')+'!',n,'success');
            setTimeout(()=>{const c=S.myChats[cid];if(c)openChat(c);},500);
        }});
    }
    async function startChat(uid){
        if(!uid)return;
        document.getElementById('profile-screen').classList.add('hidden');
        const cid=await getOrCreatePrivate(uid);
        document.getElementById('search-input').value='';
        document.getElementById('search-results-container').classList.remove('active');
        document.getElementById('chats-list-container').classList.remove('hidden');
        let att=0;
        const wait=async()=>{let c=S.myChats[cid];if(!c){const s=await db.ref('chats/'+cid).get();if(s.exists())c=s.val();}if(c)openChat(c);else if(att++<20)setTimeout(wait,150);};
        wait();
    }
    async function getOrCreatePrivate(uid){
        for(const[id,c]of Object.entries(S.myChats)){if(c.type==='private'&&c.participants?.[uid]&&c.participants?.[S.currentUserId])return id;}
        const nid='priv_'+Date.now()+'_'+Math.random().toString(36).substr(2,8);
        const ou=S.allUsers[uid];
        await db.ref('chats/'+nid).set({id:nid,type:'private',createdAt:Date.now(),participants:{[S.currentUserId]:true,[uid]:true},lastMessage:t('chatCreated'),lastMessageTime:Date.now(),name:ou?.username||'User',avatar:ou?.avatar||CONFIG.defaultAvatar});
        return nid;
    }
    function openChat(chat){
        if(!chat?.id)return;
        if(S.messagesUnsub){S.messagesUnsub();S.messagesUnsub=null;}
        S.currentChat=chat;S.currentChatId=chat.id;S.unreadCounts[chat.id]=0;
        if(chat.chatType==='channel'){
            document.getElementById('chat-title').textContent=chat.name||'Channel';
            document.getElementById('chat-subtitle').textContent=(chat.subscriberCount||0)+' '+t('subscribers');
            safeBg(document.getElementById('chat-avatar'),chat.avatar);document.getElementById('chat-avatar').innerHTML='';
            const ia=isAdm();
            document.getElementById('message-input-area').style.display=ia?'flex':'none';
            document.getElementById('channel-locked').style.display=ia?'none':'flex';
        }else if(chat.chatType==='group'){
            document.getElementById('chat-title').textContent=chat.name||'Group';
            document.getElementById('chat-subtitle').textContent=Object.keys(chat.participants||{}).length+' '+t('members');
            safeBg(document.getElementById('chat-avatar'),chat.avatar);document.getElementById('chat-avatar').innerHTML='';
            document.getElementById('message-input-area').style.display='flex';
            document.getElementById('channel-locked').style.display='none';
        }else if(chat.type==='private'&&chat.participants){
            const oid=Object.keys(chat.participants).find(id=>id!==S.currentUserId);
            const o=S.allUsers[oid];
            if(o){
                document.getElementById('chat-title').innerHTML=eh(o.username)+' '+badges(o);
                safeBg(document.getElementById('chat-avatar'),o.avatar);document.getElementById('chat-avatar').innerHTML='';
                document.getElementById('chat-subtitle').textContent=o.online?t('online'):t('offline');
            }
            document.getElementById('message-input-area').style.display='flex';
            document.getElementById('channel-locked').style.display='none';
        }
        if(window.innerWidth<=768){document.getElementById('chats-sidebar').classList.remove('active');document.getElementById('chat-area').classList.add('active');}
        else{document.getElementById('chat-area').classList.add('active');}
        loadMsgs(chat.id);renderChats();
    }
    function loadMsgs(cid){
        document.getElementById('messages-container').innerHTML='';
        const ref=db.ref('chats/'+cid+'/messages').orderByChild('timestamp');
        ref.on('child_added',snap=>{
            const m=snap.val();appendMsg(m);
            if(m.senderId!==S.currentUserId&&S.currentChatId===cid&&S.notificationsEnabled){
                const title=S.currentChat?.chatType!=='private'?(m.senderName||S.currentChat?.name):null;
                if(title)nt(title,m.text||t('newMessage'),'info');
            }
            if(m.senderId!==S.currentUserId){S.unreadCounts[cid]=(S.unreadCounts[cid]||0)+1;renderChats();}
        });
        S.messagesUnsub=()=>ref.off('child_added');
    }
    function appendMsg(m){
        const d=document.createElement('div'),out=m.senderId===S.currentUserId;
        d.className='message '+(out?'outgoing':'incoming');
        const time=fmtTime(m.timestamp);
        let sender='';
        if((S.currentChat?.chatType==='group'||S.currentChat?.chatType==='channel')&&!out)
            sender='<div class="message-sender">'+eh(m.senderName||'Anonymous')+'</div>';
        let content='',isMedia=false;
        if(m.type==='image'){isMedia=true;const opt=m.url.replace('/upload/','/upload/w_400,c_limit,q_auto,f_auto/');content='<a href="'+eh(m.url)+'" target="_blank"><img src="'+eh(opt)+'" class="message-image" loading="lazy" alt="'+t('photo')+'"></a>';}
        else if(m.type==='video'){isMedia=true;const p=m.url.replace('/upload/','/upload/w_400,c_limit,q_auto,f_auto/');content='<video controls preload="metadata" class="message-video" poster="'+eh(p)+'"><source src="'+eh(m.url)+'" type="video/mp4"></video>';}
        else{content='<div class="message-text">'+sender+eh(m.text||'')+'</div>';}
        d.innerHTML='<div class="message-bubble '+(isMedia?'media-message-bubble':'')+'">'+content+'<div class="message-meta">'+time+'</div></div>';
        const c=document.getElementById('messages-container');c.appendChild(d);c.scrollTop=c.scrollHeight;
    }
    async function sendMsg(text){
        text=(text||'').trim();
        if(!text||!S.currentChatId||!S.currentUserId||S.isSending)return;
        if(S.currentChat?.chatType==='channel'&&!isAdm()){nt(t('cannotPost'),'','error');return;}
        S.isSending=true;const inp=document.getElementById('message-input');if(inp)inp.disabled=true;
        try{
            await db.ref('chats/'+S.currentChatId+'/messages').push({text:text,senderId:S.currentUserId,senderName:S.currentUser?.username||'User',timestamp:Date.now()});
            await db.ref('chats/'+S.currentChatId).update({lastMessage:text,lastMessageTime:Date.now()});
            if(inp)inp.value='';triggerBot(S.currentChatId,S.currentChat,text);
        }catch(e){nt(t('error'),e.message,'error');}
        finally{S.isSending=false;if(inp){inp.disabled=false;inp.focus();}}
    }
    function chatInfo(){
        if(!S.currentChat)return;
        const ic=S.currentChat.chatType==='channel',ig=S.currentChat.chatType==='group';
        if(!ic&&!ig){if(S.currentChat.type==='private'&&S.currentChat.participants){const oid=Object.keys(S.currentChat.participants).find(id=>id!==S.currentUserId);if(oid)openProfile(oid);}return;}
        const ia=isAdm();let ah='';
        if(ia)ah+='<button class="modal-btn confirm" id="ci-ren" style="margin-bottom:8px">Rename</button><button class="modal-btn confirm" id="ci-aa" style="margin-bottom:8px;background:var(--group)">Add Admin</button>';
        ah+='<button class="modal-btn confirm" id="ci-am" style="margin-bottom:8px;background:var(--green)">Add Member</button>';
        ah+='<button class="modal-btn cancel" id="ci-vm" style="margin-bottom:8px">View Members</button>';
        sm({title:'Chat Info',customHtml:'<div style="color:var(--gray);font-size:15px;margin-bottom:16px">Type: '+(ic?'Channel':'Group')+'<br>Name: '+eh(S.currentChat.name||'')+'<br>'+(S.currentChat.username?'@'+eh(S.currentChat.username)+'<br>':'')+'Privacy: '+(S.currentChat.privacy||'public')+'<br>Members: '+Object.keys(S.currentChat.participants||{}).length+'</div>'+ah,confirmText:t('close'),onConfirm:()=>{}});
        setTimeout(()=>{
            document.getElementById('ci-ren')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');sm({title:'Rename',customHtml:'<input class="modal-input" id="ri" value="'+eh(S.currentChat.name||'')+'">',confirmText:t('save'),onConfirm:async()=>{const v=document.getElementById('ri')?.value?.trim();if(v){await db.ref('chats/'+S.currentChatId+'/name').set(v);S.currentChat.name=v;openChat(S.currentChat);nt(t('renamed'),'','success');}}});});
            document.getElementById('ci-aa')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');sm({title:'Add Admin',customHtml:'<input class="modal-input" id="ai" placeholder="User ID or @username">',confirmText:'Add',onConfirm:async()=>{const v=document.getElementById('ai')?.value?.trim();if(!v)return;let uid=v.replace('@','');const u=Object.values(S.allUsers).find(x=>x.searchUsername===uid||x.id===uid);if(!u){nt(t('userNotFound'),'','error');return;}await db.ref('chats/'+S.currentChatId+'/admins/'+u.id).set(true);if(!S.currentChat.participants?.[u.id])await db.ref('chats/'+S.currentChatId+'/participants/'+u.id).set(true);nt(t('adminAdded'),'','success');}});});
            document.getElementById('ci-am')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');sm({title:'Add Member',customHtml:'<input class="modal-input" id="mi" placeholder="User ID or @username">',confirmText:'Add',onConfirm:async()=>{const v=document.getElementById('mi')?.value?.trim();if(!v)return;let uid=v.replace('@','');const u=Object.values(S.allUsers).find(x=>x.searchUsername===uid||x.id===uid);if(!u){nt(t('userNotFound'),'','error');return;}const priv=u.privacySettings||{};if((priv.inviteMe||'everyone')==='nobody'&&!isAdm()){nt('User does not allow invites','','error');return;}await db.ref('chats/'+S.currentChatId+'/participants/'+u.id).set(true);if(S.currentChat.chatType==='channel'){const cnt=(await db.ref('chats/'+S.currentChatId+'/subscriberCount').get()).val()||0;await db.ref('chats/'+S.currentChatId).update({subscriberCount:cnt+1});}nt(t('memberAdded'),'','success');}});});
            document.getElementById('ci-vm')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');const list=Object.keys(S.currentChat.participants||{}).map(id=>{const u=S.allUsers[id];return(u?.username||id)+(S.currentChat.admins?.[id]?' (Admin)':'');}).join('\n');sm({title:'Members',content:list||'No members',confirmText:t('close')});});
        },100);
    }

    // ── PROFILE ─────────────────────────────────────────────
    function openProfile(uid){
        const isSelf=uid===S.currentUserId,u=isSelf?S.currentUser:S.allUsers[uid];
        if(!u){nt(t('userNotFound'),'','error');return;}
        S.viewedUserId=uid;
        safeBg(document.getElementById('profile-avatar'),u.avatar);
        document.getElementById('profile-name').innerHTML=eh(u.username||'')+' '+badges(u);
        document.getElementById('profile-substatus').textContent=isSelf?t('thisIsYou'):(u.isBot?t('bot'):(u.online?t('online'):t('offline')));
        const rows=[];
        if(u.bio)rows.push({l:'Bio',v:eh(u.bio)});
        if(u.searchUsername)rows.push({l:'Username',v:'@'+eh(u.searchUsername)});
        rows.push({l:'ID',v:String(u.id||uid)});
        if(u.createdAt)rows.push({l:'Joined',v:new Date(u.createdAt).toLocaleDateString()});
        if(isSelf&&u.email)rows.push({l:'Email',v:eh(u.email)});
        const priv=u.privacySettings||{};
        if(isSelf){rows.push({l:'Invite me',v:priv.inviteMe||'everyone'});rows.push({l:'Find me',v:priv.findMe||'everyone'});}
        document.getElementById('tg-info-list').innerHTML=rows.map(r=>'<div class="tg-info-row"><div class="tg-info-label">'+r.l+'</div><div class="tg-info-value">'+r.v+'</div></div>').join('');
        document.getElementById('tg-action-row').style.display=isSelf?'none':'flex';
        document.getElementById('edit-profile-btn').style.display=isSelf?'flex':'none';
        document.getElementById('delete-account-btn').style.display=isSelf?'block':'none';
        document.getElementById('chats-sidebar').classList.remove('active');
        document.getElementById('profile-screen').classList.remove('hidden');
    }
    function updateUI(){
        if(!S.currentUser)return;
        safeBg(document.getElementById('user-avatar'),S.currentUser.avatar);
        document.getElementById('current-username').innerHTML=eh(S.currentUser.username)+' '+badges(S.currentUser);
        const st=document.getElementById('user-status-text');
        if(st)st.textContent=S.currentUser.online?t('online'):t('offline');
    }

    // ── AUTH ───────────────────────────────────────────────
    const isYandexCallback=checkYandexCallback();

    auth.onAuthStateChanged(async(user)=>{
        if(user){
            S.currentUserId=user.uid;
            const snap=await db.ref('users/'+user.uid).get();
            if(snap.exists()){
                S.currentUser=snap.val();
                if(S.currentUser.ban){await auth.signOut();nt(t('accountBanned'),'','error');return;}
            }else{
                const un=user.email?user.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g,'')+'_'+Math.floor(Math.random()*1000):'user_'+Math.random().toString(36).substr(2,8);
                S.currentUser={id:user.uid,username:user.displayName||user.email?.split('@')[0]||'User',searchUsername:un,email:user.email||'',grant:false,checkReal:false,special:false,ban:false,bio:'Привет!',avatar:user.photoURL||CONFIG.defaultAvatar,privacySettings:{inviteMe:'everyone',findMe:'everyone'},createdAt:Date.now(),lastSeen:Date.now(),online:true};
                await db.ref('users/'+user.uid).set(S.currentUser);
            }
            await updSelf({online:true,lastSeen:Date.now()});
            document.getElementById('auth-screen').style.display='none';
            document.getElementById('main-screen').classList.add('active');
            updateUI();loadUsers();loadMyChats();loadStories();loadAnn();applyLang();startBanCheck();
        }else{
            cleanup();
            document.getElementById('main-screen').classList.remove('active');
            document.getElementById('auth-screen').style.display='flex';
            applyLang();
        }
    });

    function cleanup(){
        if(S.messagesUnsub)S.messagesUnsub();if(S.chatsUnsub)S.chatsUnsub();
        if(S.storiesUnsub)S.storiesUnsub();if(S.annUnsub)S.annUnsub();
        if(banTmr)clearInterval(banTmr);
        if(S.mvtidWatchdog)clearInterval(S.mvtidWatchdog);
        S.messagesUnsub=S.chatsUnsub=S.storiesUnsub=S.annUnsub=null;
        S.currentUser=S.currentUserId=S.currentChat=S.currentChatId=null;
    }
    let banTmr=null;
    function startBanCheck(){
        if(banTmr)clearInterval(banTmr);
        banTmr=setInterval(async()=>{
            if(!S.currentUserId)return;
            try{const s=await db.ref('users/'+S.currentUserId+'/ban').get();if(s.val()===true){nt(t('accountBanned'),'','error');await auth.signOut();}}catch(e){}
        },CONFIG.banCheckInterval);
    }

    // ── EVENT LISTENERS ─────────────────────────────────────
    document.getElementById('yandex-login-btn').addEventListener('click',yandexLogin);
    document.getElementById('mvtid-login-btn').addEventListener('click',mvtidLogin);

    document.getElementById('login-btn').addEventListener('click',async()=>{
        const e=document.getElementById('login-username').value.trim(),p=document.getElementById('login-password').value.trim();
        if(!e||!p){nt(t('fillFields'),'','error');return;}
        try{await auth.signInWithEmailAndPassword(e,p);}
        catch(err){nt(err.code==='auth/invalid-credential'?t('invalidCredentials'):err.message,'','error');}
    });
    document.getElementById('register-btn').addEventListener('click',async()=>{
        if(!document.getElementById('age-checkbox').checked){nt('13+','','error');return;}
        if(!document.getElementById('privacy-checkbox').checked){nt('Accept Privacy Policy','','error');return;}
        const un=document.getElementById('register-username').value.trim(),em=document.getElementById('register-email').value.trim(),pw=document.getElementById('register-password').value.trim();
        if(!un||!em||!pw){nt(t('fillFields'),'','error');return;}
        if(pw.length<6){nt(t('passwordMin6'),'','error');return;}
        try{
            const r=await auth.createUserWithEmailAndPassword(em,pw);const uid=r.user.uid;
            const sun=em.split('@')[0].replace(/[^a-zA-Z0-9_]/g,'')+'_'+Math.floor(Math.random()*1000);
            await db.ref('users/'+uid).set({id:uid,username:un,searchUsername:sun,email:em,grant:false,checkReal:false,special:false,ban:false,bio:'Привет!',avatar:'https://ui-avatars.com/api/?name='+encodeURIComponent(un)+'&background=2b5278&color=fff&size=256',privacySettings:{inviteMe:'everyone',findMe:'everyone'},createdAt:Date.now(),lastSeen:Date.now(),online:true});
            await r.user.updateProfile({displayName:un});
        }catch(e){nt(e.code==='auth/email-already-in-use'?t('emailTaken'):e.message,'','error');}
    });
    document.getElementById('logout-btn').addEventListener('click',async()=>{
        if(S.currentUserId)await updSelf({online:false,lastSeen:Date.now()});
        cleanup();await auth.signOut();
    });
    function updRegBtn(){document.getElementById('register-btn').disabled=!(document.getElementById('age-checkbox')?.checked&&document.getElementById('privacy-checkbox')?.checked);}
    document.getElementById('age-checkbox').addEventListener('change',updRegBtn);
    document.getElementById('privacy-checkbox').addEventListener('change',updRegBtn);
    document.getElementById('show-register').addEventListener('click',e=>{e.preventDefault();document.getElementById('login-form').style.display='none';document.getElementById('register-form').style.display='block';});
    document.getElementById('show-login').addEventListener('click',e=>{e.preventDefault();document.getElementById('register-form').style.display='none';document.getElementById('login-form').style.display='block';});

    document.getElementById('send-btn').addEventListener('click',()=>sendMsg(document.getElementById('message-input').value));
    document.getElementById('message-input').addEventListener('keypress',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMsg(e.target.value);}});
    function showSidebar(){document.getElementById('chat-area').classList.remove('active');document.getElementById('profile-screen').classList.add('hidden');document.getElementById('settings-screen').classList.add('hidden');document.getElementById('chats-sidebar').classList.add('active');}
    document.getElementById('back-to-chats').addEventListener('click',showSidebar);
    document.getElementById('back-from-profile').addEventListener('click',showSidebar);
    document.getElementById('back-from-settings').addEventListener('click',showSidebar);
    document.getElementById('profile-click-area').addEventListener('click',()=>openProfile(S.currentUserId));
    document.getElementById('user-avatar').addEventListener('click',()=>openProfile(S.currentUserId));
    document.getElementById('search-btn').addEventListener('click',()=>document.getElementById('search-input').focus());
    document.getElementById('settings-menu-btn').addEventListener('click',()=>{document.getElementById('settings-screen').classList.remove('hidden');document.getElementById('chats-sidebar').classList.remove('active');});
    document.getElementById('search-input').addEventListener('input',debounce(e=>doSearch(e.target.value),300));
    document.querySelectorAll('.tab-btn').forEach(b=>{b.addEventListener('click',()=>{document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');S.activeTab=b.dataset.tab;document.getElementById('search-results-container').classList.remove('active');document.getElementById('chats-list-container').classList.remove('hidden');document.getElementById('search-input').value='';renderChats();});});
    document.getElementById('create-chat-btn').addEventListener('click',()=>{
        sm({title:t('create'),customHtml:'<button class="modal-btn confirm" id="cr-ch" style="background:var(--channel);margin-bottom:8px">Channel</button><button class="modal-btn confirm" id="cr-gr" style="background:var(--group)">Group</button>',confirmText:t('close'),cancelText:'',onConfirm:()=>{}});
        setTimeout(()=>{document.getElementById('cr-ch')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');createCG('channel');});document.getElementById('cr-gr')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');createCG('group');});},100);
    });

    document.getElementById('settings-edit-profile').addEventListener('click',()=>{
        if(!S.currentUser)return;
        sm({title:t('setEditProfile'),customHtml:'<label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Name</label><input class="modal-input" id="sn" value="'+eh(S.currentUser.username||'')+'"><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Username</label><input class="modal-input" id="su" value="'+eh(S.currentUser.searchUsername||'')+'"><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Bio</label><input class="modal-input" id="sb" value="'+eh(S.currentUser.bio||'')+'">',confirmText:t('save'),onConfirm:async()=>{
            const name=document.getElementById('sn')?.value?.trim(),uname=document.getElementById('su')?.value?.trim().toLowerCase(),bio=document.getElementById('sb')?.value?.trim();
            if(!name){nt(t('fillFields'),'','error');return;}
            if(uname&&uname!==S.currentUser.searchUsername){if(!/^[a-zA-Z0-9_]+$/.test(uname)){nt('Username: a-z, 0-9, _','','error');return;}if(Object.values(S.allUsers).some(u=>u.searchUsername===uname&&u.id!==S.currentUserId)){nt('Username taken','','error');return;}}
            const upd={};if(name!==S.currentUser.username)upd.username=name;if(uname!==S.currentUser.searchUsername)upd.searchUsername=uname;if(bio!==(S.currentUser.bio||''))upd.bio=bio;
            if(Object.keys(upd).length){await updSelf(upd);Object.assign(S.currentUser,upd);updateUI();nt(t('profileUpdated'),'','success');}
        }});
    });
    document.getElementById('settings-privacy').addEventListener('click',()=>{
        if(!S.currentUser)return;const priv=S.currentUser.privacySettings||{};
        sm({title:t('setPrivacy'),customHtml:'<label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px">Who can invite me?</label><select class="modal-input" id="pi"><option value="everyone" '+((priv.inviteMe||'everyone')==='everyone'?'selected':'')+'>Everyone</option><option value="nobody" '+(priv.inviteMe==='nobody'?'selected':'')+'>Nobody</option></select><label style="color:var(--gray);font-size:12px;display:block;margin-bottom:4px;margin-top:10px">Who can find me?</label><select class="modal-input" id="pf"><option value="everyone" '+((priv.findMe||'everyone')==='everyone'?'selected':'')+'>Everyone</option><option value="username" '+(priv.findMe==='username'?'selected':'')+'>Only by username</option><option value="nobody" '+(priv.findMe==='nobody'?'selected':'')+'>Nobody</option></select>',confirmText:t('save'),onConfirm:async()=>{
            const im=document.getElementById('pi')?.value||'everyone',fm=document.getElementById('pf')?.value||'everyone';
            await updSelf({privacySettings:{inviteMe:im,findMe:fm}});
            S.currentUser.privacySettings={inviteMe:im,findMe:fm};nt(t('privacySaved'),'','success');
        }});
    });
    document.getElementById('settings-create-channel').addEventListener('click',()=>createCG('channel'));
    document.getElementById('settings-create-group').addEventListener('click',()=>createCG('group'));

    document.getElementById('settings-language').addEventListener('click',()=>{
        sm({title:t('languageTitle'),customHtml:'<div class="lang-switch" id="l-ru" style="margin-bottom:8px;'+(curLang==='ru'?'border:2px solid var(--accent)':'')+'"><span class="lang-flag">🇷</span><span>'+t('russian')+'</span>'+(curLang==='ru'?'<span class="material-symbols-rounded" style="color:var(--green);margin-left:auto">check_circle</span>':'')+'</div><div class="lang-switch" id="l-en" style="'+(curLang==='en'?'border:2px solid var(--accent)':'')+'"><span class="lang-flag">🇬🇧</span><span>'+t('english')+'</span>'+(curLang==='en'?'<span class="material-symbols-rounded" style="color:var(--green);margin-left:auto">check_circle</span>':'')+'</div>',confirmText:t('close'),cancelText:'',onConfirm:()=>{}});
        setTimeout(()=>{document.getElementById('l-ru')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');changeLang('ru');});document.getElementById('l-en')?.addEventListener('click',()=>{document.getElementById('modal-overlay').classList.add('hidden');changeLang('en');});},100);
    });
    document.getElementById('settings-announcements')?.addEventListener('click',()=>{
        const items=Object.values(S.announcements||{});
        sm({title:'Announcements',content:items.length?items.map(a=>eh(a.text||a.title||'')).join('\n\n'):'—',confirmText:'OK'});
    });
    document.getElementById('settings-support').addEventListener('click',()=>sm({title:t('setSupport'),content:t('supportContact'),confirmText:'OK'}));

    // Повторная аутентификация: для OAuth-аккаунтов пароль выводится, для email — запрашивается
    async function reauthForDelete(user){
        const u=S.currentUser||{};
        let cred;
        if(u.yandexId){
            cred=firebase.auth.EmailAuthProvider.credential(user.email,await oauthPass('yandex',u.yandexId));
        }else if(u.mvtidId){
            cred=firebase.auth.EmailAuthProvider.credential(user.email||('mvtid_'+u.mvtidId+'@mvtid.local'),await oauthPass('mvtid',u.mvtidId));
        }else{
            const pw=window.prompt('Введите пароль для подтверждения удаления:');
            if(!pw)return false;
            cred=firebase.auth.EmailAuthProvider.credential(user.email,pw);
        }
        await user.reauthenticateWithCredential(cred);
        return true;
    }
    async function handleDelete(){
        const user=auth.currentUser;if(!user||!S.currentUserId)return;
        sm({title:t('deleteTitle'),content:t('deleteConfirm'),confirmText:t('delete'),onConfirm:async()=>{
            try{
                if(!await reauthForDelete(user))return;
                const uid=S.currentUserId,rec=S.currentUser||{};
                await db.ref('users/'+uid).remove();
                await db.ref('profiles/'+uid).remove().catch(()=>{});
                if(rec.mvtidId)await db.ref('mvtidIndex/'+String(rec.mvtidId)).remove().catch(()=>{});
                await user.delete();
                await auth.signOut();
            }catch(e){
                if(e.code==='auth/requires-recent-login')nt('Security','Войдите заново и повторите','warning');
                else nt(t('error'),e.message,'error');
            }
        }});
    }
    document.getElementById('settings-delete').addEventListener('click',handleDelete);
    document.getElementById('delete-account-btn').addEventListener('click',handleDelete);

    document.getElementById('profile-avatar').addEventListener('click',async()=>{
        if(!S.currentUser||!S.currentUserId)return;
        const inp=document.createElement('input');inp.type='file';inp.accept='image/*';
        inp.onchange=async(e)=>{const f=e.target.files[0];if(!f)return;try{nt(t('uploading'),'','info');const r=await uploadFile(f);await updSelf({avatar:r.secure_url});S.currentUser.avatar=r.secure_url;updateUI();safeBg(document.getElementById('profile-avatar'),r.secure_url);nt(t('avatarUpdated'),'','success');}catch(err){nt(t('error'),err.message,'error');}};
        inp.click();
    });
    document.getElementById('edit-profile-btn').addEventListener('click',()=>{
        sm({title:'Edit Bio',customHtml:'<input class="modal-input" id="eb" value="'+eh(S.currentUser?.bio||'')+'">',confirmText:t('save'),onConfirm:async()=>{const b=document.getElementById('eb')?.value?.trim();if(b!==undefined&&S.currentUserId){await updSelf({bio:b});S.currentUser.bio=b;openProfile(S.currentUserId);}}});
    });
    document.getElementById('tg-act-message')?.addEventListener('click',()=>{if(S.viewedUserId&&S.viewedUserId!==S.currentUserId)startChat(S.viewedUserId);});
    document.getElementById('tg-act-mute')?.addEventListener('click',()=>{S.notificationsEnabled=!S.notificationsEnabled;nt(S.notificationsEnabled?t('notificationsON'):t('notificationsOFF'),'',S.notificationsEnabled?'success':'warning');});
    document.getElementById('tg-act-more')?.addEventListener('click',()=>{const u=S.viewedUserId===S.currentUserId?S.currentUser:S.allUsers[S.viewedUserId];if(!u)return;sm({title:u.username||'Profile',content:'@'+(u.searchUsername||'')+'\nID: '+(u.id||S.viewedUserId)+'\n'+(u.bio||''),confirmText:t('close')});});
    document.getElementById('chat-header-info').addEventListener('click',()=>{if(S.currentChat?.type==='private'&&S.currentChat.participants){const oid=Object.keys(S.currentChat.participants).find(id=>id!==S.currentUserId);if(oid)openProfile(oid);}});
    document.getElementById('chat-info-btn').addEventListener('click',chatInfo);

    document.getElementById('file-upload').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;if(f.size>CONFIG.maxFileSize){nt(t('tooLarge'),t('max100MB'),'error');return;}if(!f.type.startsWith('image/')&&!f.type.startsWith('video/')){nt(t('imagesOnly'),'','error');return;}sendMedia(f);e.target.value='';});
    const mc=document.getElementById('messages-container');
    mc.addEventListener('dragover',e=>e.preventDefault());
    mc.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f&&(f.type.startsWith('image/')||f.type.startsWith('video/'))){const inp=document.getElementById('file-upload');inp.files=e.dataTransfer.files;inp.dispatchEvent(new Event('change'));}});

    if(window.innerWidth<=768){document.getElementById('chat-area').classList.remove('active');document.getElementById('chats-sidebar').classList.add('active');}

    applyLang();
    console.log('Collaps Chat Ready ✓');
    