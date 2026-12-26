(() => {
  const root = document.documentElement;
  const header = document.querySelector(".cabecalho");
  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".navegacao");
  const mobile = window.matchMedia("(max-width: 850px)");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const year = document.getElementById("ano-atual");
  if (year) year.textContent = String(new Date().getFullYear());

  if (header && menuButton && navigation) {
    const closeMenu = (restoreFocus = false) => {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Abrir menu");
      header.classList.remove("menu-aberto");
      if (restoreFocus) menuButton.focus();
    };
    menuButton.hidden = false;
    menuButton.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute(
        "aria-label",
        open ? "Fechar menu" : "Abrir menu",
      );
      header.classList.toggle("menu-aberto", open);
    });
    navigation.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (!link) return;
      const target = document.getElementById(link.hash.slice(1));
      if (target && mobile.matches) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
      closeMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        menuButton.getAttribute("aria-expanded") === "true"
      )
        closeMenu(true);
    });
    document.addEventListener("click", (event) => {
      if (!header.contains(event.target)) closeMenu();
    });
    header.addEventListener("focusout", (event) => {
      if (!header.contains(event.relatedTarget)) closeMenu();
    });
    mobile.addEventListener("change", () => closeMenu());
    const updateHeader = () =>
      header.classList.toggle("rolou", window.scrollY > 24);
    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();
    // Mede o cabeçalho real para que as âncoras também funcionem com zoom.
    if ("ResizeObserver" in window) {
      new ResizeObserver(() =>
        root.style.setProperty(
          "--altura-cabecalho",
          `${header.offsetHeight}px`,
        ),
      ).observe(header);
    }
    root.classList.add("com-js");
  }

  if ("IntersectionObserver" in window) {
    const links = [...document.querySelectorAll(".navegacao a")];
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          for (const link of links) {
            if (link.hash === `#${entry.target.id}`)
              link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          }
        }
      },
      { rootMargin: "-15% 0px -55% 0px", threshold: 0 },
    );
    document
      .querySelectorAll("main section[id]")
      .forEach((section) => sectionObserver.observe(section));

    if (!motion.matches) {
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.remove("pendente");
            observer.unobserve(entry.target);
          }
        },
        { threshold: 0.08 },
      );
      document
        .querySelectorAll(
          ".inicio .destaque, .inicio h1, .descricao-inicio, .acoes-inicio, .sobre-composicao, .servicos-intro, .servico-card, .portfolio-intro, .projeto-card, .contato-container",
        )
        .forEach((element) => {
          element.classList.add("revelar", "pendente");
          revealObserver.observe(element);
        });
      // Um link ou atalho de teclado nunca deve focar conteúdo invisível.
      document.addEventListener("focusin", (event) => {
        event.target.closest(".pendente")?.classList.remove("pendente");
      });
      motion.addEventListener("change", (event) => {
        if (event.matches) {
          document
            .querySelectorAll(".pendente")
            .forEach((element) => element.classList.remove("pendente"));
          revealObserver.disconnect();
        }
      });
    }
  }

  // Player do YouTube: reprodução dentro do modal e tratamento de vídeos sem incorporação.
  const videoModal = document.getElementById("video-modal");
  const videoPlayerContainer = document.getElementById("video-player-container");
  const videoNotice = document.getElementById("video-aviso");
  const videoTitle = document.getElementById("video-modal-titulo");
  const closeVideo = videoModal?.querySelector(".video-modal-fechar");
  let lastVideoTrigger = null;
  let youtubePlayer = null;
  let youtubeApiPromise = null;
  let activeVideoId = null;

  const loadYouTubeApi = () => {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (youtubeApiPromise) return youtubeApiPromise;

    youtubeApiPromise = new Promise((resolve, reject) => {
      const previousCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previousCallback === "function") previousCallback();
        resolve(window.YT);
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => reject(new Error("Não foi possível carregar o player."));
      document.head.appendChild(script);
    });
    return youtubeApiPromise;
  };

  const resetVideoPlayer = () => {
    if (youtubePlayer) {
      youtubePlayer.destroy();
      youtubePlayer = null;
    }
    videoPlayerContainer.innerHTML = '<div id="video-player" class="video-player"></div>';
    videoPlayerContainer.hidden = false;
    videoNotice.hidden = true;
  };

  const hideVideo = () => {
    if (!videoModal || !videoPlayerContainer) return;
    activeVideoId = null;
    resetVideoPlayer();
    videoModal.classList.remove("aberto");
    videoModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("video-aberto");
    lastVideoTrigger?.focus();
  };

  document.querySelectorAll("[data-video]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      if (!videoModal || !videoPlayerContainer) return;
      lastVideoTrigger = trigger;
      const id = trigger.dataset.video;
      activeVideoId = id;
      resetVideoPlayer();
      videoTitle.textContent = trigger.dataset.title || "Reproduzindo filme";
      videoModal.classList.add("aberto");
      videoModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("video-aberto");
      closeVideo?.focus();

      loadYouTubeApi()
        .then((YT) => {
          if (activeVideoId !== id || !videoModal.classList.contains("aberto")) return;
          youtubePlayer = new YT.Player("video-player", {
            videoId: id,
            playerVars: {
              autoplay: 1,
              playsinline: 1,
              rel: 0,
              modestbranding: 1,
              iv_load_policy: 3,
            },
            events: {
              onReady: (event) => {
                event.target.getIframe().setAttribute(
                  "sandbox",
                  "allow-scripts allow-same-origin allow-presentation",
                );
                event.target.playVideo();
              },
              onError: () => {
                videoPlayerContainer.hidden = true;
                videoNotice.hidden = false;
              },
            },
          });
        })
        .catch(() => {
          if (activeVideoId !== id) return;
          videoPlayerContainer.hidden = true;
          videoNotice.hidden = false;
        });
    });
  });

  closeVideo?.addEventListener("click", hideVideo);
  videoModal?.addEventListener("click", (event) => {
    if (event.target === videoModal) hideVideo();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && videoModal?.classList.contains("aberto")) hideVideo();
  });
})();
