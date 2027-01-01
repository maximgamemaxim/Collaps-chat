
        const mirrors = [
            { name: "Зеркало 1", url: "https://collapschat.l.cd/" },
            { name: "Зеркало 2", url: "https://collapschat.env.pm/" },
            { name: "Зеркало 3", url: "https://collapschat.bbroot.com/" },
            { name: "Зеркало 4", url: "https://collapschat.devs.surf/" },
            { name: "Зеркало 5", url: "https://collapschat.vexr.dev/" },
            { name: "Зеркало 6", url: "https://www.collapschat.nx.kg/" },
            { name: "Зеркало 7", url: "https://collapschat.id.thatako.net/" },
            { name: "Зеркало 8", url: "https://collapschat.jsx.pm/" },
            { name: "Зеркало 9", url: "https://collapschat.is-cool.dev/" }
        ];

        function renderMirrors() {
            const container = document.getElementById('mirrors-list');
            container.innerHTML = mirrors.map((mirror, index) => `
                <a href="${mirror.url}" class="mirror-item" target="_blank" rel="noopener noreferrer">
                    <div class="mirror-icon">
                        <span class="material-symbols-rounded">open_in_new</span>
                    </div>
                    <div class="mirror-info">
                        <div class="mirror-name">${mirror.name}</div>
                        <div class="mirror-url">${mirror.url}</div>
                    </div>
                </a>
            `).join('');
        }

        renderMirrors();
    