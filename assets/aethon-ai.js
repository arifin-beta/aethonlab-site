/* AETHON AI — small in-browser assistant for aethonlab.cv.
   Answers from the text of this site only. No requests, no storage, no cookies. */
(function () {
  "use strict";

  var root = document.querySelector("[data-ai]");
  if (!root) return;

  var panel = root.querySelector(".ai-panel");
  var msgs = root.querySelector("[data-ai-msgs]");
  var form = root.querySelector("[data-ai-form]");
  var input = root.querySelector("[data-ai-input]");
  var closeBtn = root.querySelector("[data-ai-close]");
  var openers = Array.prototype.slice.call(document.querySelectorAll("[data-ai-open]"));
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var EMAIL = "hello@aethonlab.cv";
  var BETACHAT = "https://betachat.aethonlab.cv";
  var HUB = "https://ssc-daily-production.up.railway.app/";
  var greeted = false;
  var lastTrigger = null;

  var WELCOME_EN =
    "Hello. I'm AETHON AI, the in-browser assistant of Aethon Lab.\n" +
    "Ask me about the projects, the lab, or how to get in touch.";
  var WELCOME_BN =
    "হ্যালো! আমি AETHON AI — Aethon Lab-এর ইন-ব্রাউজার সহকারী।\n" +
    "প্রজেক্ট, ল্যাব বা যোগাযোগ নিয়ে যা জানতে চাও জিজ্ঞেস করো।";

  /* ---------- panel open / close ---------- */
  function isOpen() {
    return !panel.hidden;
  }

  function openPanel(trigger) {
    lastTrigger = trigger || lastTrigger;
    panel.hidden = false;
    root.classList.add("is-open");
    for (var i = 0; i < openers.length; i++) openers[i].setAttribute("aria-expanded", "true");
    if (!greeted) {
      greeted = true;
      addMessage("bot", /[\u0980-\u09FF]/.test(document.documentElement.lang || "") ? WELCOME_BN : WELCOME_EN);
      var foot = root.querySelector(".ai-foot");
      if (foot && getLlmEndpoint()) {
        foot.textContent = "Local brain + cloud model via lab proxy · no cookies, no storage";
      }
    }
    window.setTimeout(function () {
      if (isOpen()) input.focus();
    }, 30);
  }

  function closePanel() {
    panel.hidden = true;
    root.classList.remove("is-open");
    for (var i = 0; i < openers.length; i++) openers[i].setAttribute("aria-expanded", "false");
    if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
  }

  for (var i = 0; i < openers.length; i++) {
    openers[i].addEventListener("click", function (event) {
      event.preventDefault();
      if (isOpen()) closePanel();
      else openPanel(event.currentTarget);
    });
  }
  closeBtn.addEventListener("click", closePanel);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      closePanel();
    }
  });

  /* ---------- rendering ---------- */
  // Safe mini-formatting for replies: **bold**, `code`, and "- " list lines.
  // Builds DOM nodes only (never innerHTML), so model output can't inject markup.
  function appendInline(el, line) {
    var parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        var strong = document.createElement("strong");
        strong.textContent = part.slice(2, -2);
        el.appendChild(strong);
      } else if (/^`[^`]+`$/.test(part)) {
        var code = document.createElement("code");
        code.textContent = part.slice(1, -1);
        el.appendChild(code);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    }
  }

  function setRichText(el, text) {
    el.textContent = "";
    var lines = String(text).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      if (i) el.appendChild(document.createElement("br"));
      appendInline(el, lines[i].replace(/^\s*[-*]\s+/, "\u2022 "));
    }
  }

  function addMessage(who, text) {
    var el = document.createElement("div");
    el.className = "ai-msg ai-msg-" + who;
    if (who === "bot") setRichText(el, text);
    else el.textContent = text;
    msgs.appendChild(el);
    msgs.scrollTop = msgs.scrollHeight;
    return el;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.className = "ai-sr";
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function renderReply(reply) {
    if (!reply) return;
    var el = addMessage("bot", reply.text);
    if (reply.link) {
      el.appendChild(document.createElement("br"));
      var a = document.createElement("a");
      a.href = reply.link.href;
      a.textContent = reply.link.label;
      if (reply.link.external) {
        a.target = "_blank";
        a.rel = "noopener";
      }
      el.appendChild(a);
    }
    if (reply.copy) {
      el.appendChild(document.createElement("br"));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ai-inline-btn";
      btn.textContent = "Copy email";
      btn.addEventListener("click", function () {
        copyText(EMAIL).then(function (ok) {
          btn.textContent = ok ? "Copied" : "Select and copy";
          if (ok) btn.dataset.copied = "true";
        });
      });
      el.appendChild(btn);
    }
    msgs.scrollTop = msgs.scrollHeight;
  }

  /* ---------- LLM path (optional, server-side proxy on ssc-daily) ---------- */
  var history = [];

  function getLlmEndpoint() {
    return (root.getAttribute("data-llm-endpoint") || "").trim();
  }

  function addTyping() {
    var el = addMessage("bot", "…");
    el.classList.add("ai-typing");
    return el;
  }

  function askLlm(text, placeholder) {
    var endpoint = getLlmEndpoint();
    if (!endpoint) {
      placeholder.remove();
      renderReply(brain(text));
      return;
    }
    history.push({ role: "user", content: text });
    if (history.length > 10) history = history.slice(-10);
    var opts = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-10) })
    };
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(15000);
    }
    fetch(endpoint, opts)
      .then(function (r) {
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      })
      .then(function (res) {
        var reply = res.ok && res.data && res.data.reply ? String(res.data.reply) : "";
        if (!reply) throw new Error("no reply");
        history.push({ role: "assistant", content: reply });
        placeholder.classList.remove("ai-typing");
        setRichText(placeholder, reply);
        msgs.scrollTop = msgs.scrollHeight;
      })
      .catch(function () {
        placeholder.remove();
        renderReply(brain(text));
      });
  }

  // Site actions (scroll, copy email, open privacy) always stay local & instant,
  // even when the LLM endpoint is configured.
  var ACTION_RE = /^(open|go to|goto|show|take me to|scroll to|see)\b|দেখাও|খোলো|যাও|\bcopy\b|কপি/;

  function submit(text) {
    var clean = String(text || "").trim();
    if (!clean) return;
    addMessage("user", clean);
    if (ACTION_RE.test(clean.toLowerCase())) {
      renderReply(brain(clean));
      return;
    }
    askLlm(clean, addTyping());
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var value = input.value;
    input.value = "";
    submit(value);
  });

  var chipEls = root.querySelectorAll("[data-ai-chip]");
  for (var c = 0; c < chipEls.length; c++) {
    chipEls[c].addEventListener("click", function (event) {
      submit(event.currentTarget.getAttribute("data-ai-chip"));
    });
  }

  /* ---------- actions ---------- */
  function scrollToId(id) {
    if (id === "top") {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  /* ---------- the brain ---------- */
  function brain(raw) {
    var text = String(raw || "").trim();
    var q = text.toLowerCase();
    var bn = /[\u0980-\u09FF]/.test(text);

    function T(en, b) {
      return bn ? b : en;
    }

    var mailReply = {
      text: T(
        "The one inbox for business, projects or a simple hello:\nhello@aethonlab.cv",
        "ব্যবসা, প্রজেক্ট বা শুধু হ্যালো বলার একটাই ইনবক্স:\nhello@aethonlab.cv"
      ),
      copy: true
    };

    /* navigation — checked first so "go to contact" scrolls instead of only quoting */
    if (/^(open|go to|goto|show|take me to|scroll to|see)\b|দেখাও|খোলো|যাও/.test(q)) {
      if (/privacy/.test(q)) {
        return {
          text: T("Here is the privacy note.", "এই যে প্রাইভেসি নোট।"),
          link: { href: "/privacy.html", label: T("Privacy", "প্রাইভেসি") }
        };
      }
      if (/notes?|লেখা|নোট/.test(q)) {
        return {
          text: T("Notes from the bench — short write-ups on what was built.", "বেঞ্চ থেকে নোট — কী বানানো হলো, তার ছোট লেখা।"),
          link: { href: "/notes/", label: T("Open Notes", "Notes খোলো") }
        };
      }
      if (/(work|project) page|full work|all work|work\.html/.test(q)) {
        return {
          text: T("Here is the full work page.", "এই যে পুরো কাজের পাতা।"),
          link: { href: "/work.html", label: T("Work", "কাজ") }
        };
      }
      if (/contact|email|hello/.test(q)) {
        scrollToId("contact");
        return Object.assign({}, mailReply, {
          text: T("Scrolled to contact.\nThe one inbox for business, projects or a simple hello:\nhello@aethonlab.cv",
            "যোগাযোগের জায়গায় নিয়ে এলাম।\nব্যবসা, প্রজেক্ট বা শুধু হ্যালো বলার একটাই ইনবক্স:\nhello@aethonlab.cv")
        });
      }
      if (/lab|about/.test(q)) {
        scrollToId("lab");
        return { text: T("Scrolled to the lab section.", "ল্যাব সেকশনে নিয়ে এলাম।") };
      }
      if (/work|project/.test(q)) {
        scrollToId("work");
        return { text: T("Scrolled to the work section.", "Work সেকশনে নিয়ে এলাম।") };
      }
      if (/top|home|start/.test(q)) {
        scrollToId("top");
        return { text: T("Back to the top.", "একদম উপরে ফিরে এলাম।") };
      }
    }

    /* who / what are you */
    if (/who are you|what are you|your name|which (ai|model)|what model|are you (a )?(real|human|bot|ai|robot)|gpt|chatgpt|language model|কে তুমি|তুমি কে|তোমার নাম/.test(q)) {
      if (getLlmEndpoint()) {
        return {
          text: T(
            "I'm AETHON AI — the assistant of Aethon Lab. I can answer with a small cloud model (Token Harbor) and fall back to what's on this page when needed. No cookies, no accounts, nothing stored in your browser.",
            "আমি AETHON AI — Aethon Lab-এর সহকারী। ছোট একটা ক্লাউড মডেল (Token Harbor) দিয়ে উত্তর দিই, দরকার হলে এই পেজের তথ্যে ফিরে যাই। কোনো কুকি নেই, অ্যাকাউন্ট নেই, ব্রাউজারে কিছু সেভ হয় না।"
          )
        };
      }
      return {
        text: T(
          "I'm AETHON AI — a small assistant written for this site. No language model sits behind me yet: I match what you type against what's on this page. Nothing you type leaves the page.",
          "আমি AETHON AI — এই সাইটের জন্য লেখা ছোট সহকারী। আমার পেছনে কোনো ভাষা-মডেল নেই; তুমি যা লেখো সেটা এই পেজের কথার সাথে মিলিয়ে উত্তর দিই। তুমি যা লেখো তা কোথাও যায় না।"
        )
      };
    }

    /* help */
    if (/what can you do|how can you help|^help$|what do you know|commands|কি করতে পার|কী করতে পার|সাহায্য/.test(q)) {
      return {
        text: T(
          "I can answer questions about this page:\n" +
            "• What Aethon Lab is, and who runs it\n" +
            "• BetaChat, AETHON and the AETHON Hub\n" +
            "• How to get in touch, and the privacy note\n" +
            "• Where the lab is based and how it works\n" +
            "You can also say \u201cshow work\u201d, \u201copen notes\u201d, \u201cgo to contact\u201d or \u201ccopy email\u201d.",
          "এই পেজ নিয়ে যেসব প্রশ্নের উত্তর দিতে পারি:\n" +
            "• Aethon Lab কী, কে চালায়\n" +
            "• BetaChat, AETHON আর AETHON Hub\n" +
            "• যোগাযোগ, আর প্রাইভেসি\n" +
            "• ল্যাব কোথায়, কীভাবে কাজ করে\n" +
            "\u201cshow work\u201d, \u201copen notes\u201d, \u201cgo to contact\u201d বা \u201ccopy email\u201d-ও বলতে পারো।"
        )
      };
    }

    /* privacy */
    if (/privacy|privat|cookie|track|analytic|data|গোপনীয়তা|কুকি|ডেটা/.test(q)) {
      return {
        text: T(
          "No cookies, no analytics, no tracking pixels, no accounts. Nothing is stored in your browser either. This assistant runs locally and sends nothing you type anywhere.",
          "কোনো কুকি নেই, অ্যানালিটিক্স নেই, ট্র্যাকিং নেই, অ্যাকাউন্ট নেই। ব্রাউজারেও কিছু সেভ হয় না। এই সহকারী এখানেই চলে, তুমি যা লেখো তা কোথাও যায় না।"
        ),
        link: {
          href: "/privacy.html",
          label: T("Read the privacy note", "প্রাইভেসি নোট পড়ো")
        }
      };
    }

    /* contact / email */
    if (/contact|e-?mail|mail|write to|reach|hire|talk|message|hello@|যোগাযোগ|মেইল|ইমেইল|চিঠি/.test(q)) {
      if (/\bcopy\b|কপি/.test(q)) {
        copyText(EMAIL).then(function (ok) {
          if (ok) addMessage("bot", T("Copied hello@aethonlab.cv to your clipboard.", "hello@aethonlab.cv ক্লিপবোর্ডে কপি করেছি।"));
          else addMessage("bot", T("Could not copy automatically — select hello@aethonlab.cv and copy it.", "নিজে থেকে কপি হলো না — hello@aethonlab.cv সিলেক্ট করে কপি করো।"));
        });
        return null;
      }
      return mailReply;
    }

    /* BetaChat */
    if (/beta ?chat|betachat/.test(q)) {
      if (/\b(open|visit|launch|go to|start)\b|খোলো|যাও/.test(q)) {
        window.open(BETACHAT, "_blank", "noopener");
        return {
          text: T("Opening BetaChat in a new tab.", "BetaChat নতুন ট্যাবে খুলে দিচ্ছি।")
        };
      }
      return {
        text: T(
          "BetaChat is a free real-time chat app. Use it in any modern browser, install it as a PWA, or get the Android APK from GitHub Releases.",
          "BetaChat একটা ফ্রি রিয়েল-টাইম চ্যাট অ্যাপ। যেকোনো আধুনিক ব্রাউজারে চলে, PWA হিসেবে ইনস্টল করা যায়, আর GitHub Releases থেকে Android APK পাওয়া যায়।"
        ),
        link: {
          href: BETACHAT,
          label: "betachat.aethonlab.cv",
          external: true
        }
      };
    }

    /* the AETHON Hub */
    if (/hub|study (app|hub|tool)|planner|ফোকাস|প্ল্যানার/.test(q)) {
      if (/\b(open|visit|launch|go to|start)\b|খোলো|যাও/.test(q)) {
        window.open(HUB, "_blank", "noopener");
        return { text: T("Opening the AETHON Hub in a new tab.", "AETHON Hub নতুন ট্যাবে খুলে দিচ্ছি।") };
      }
      return {
        text: T(
          "AETHON Hub is a browser hub for study and the day: planner, routine, tasks, notes, a focus timer, a calculator, seven small games and a built-in assistant. Everything you enter stays in your browser's storage.",
          "AETHON Hub হলো পড়াশোনা আর দিন গোছানোর ব্রাউজার-হাব: প্ল্যানার, রুটিন, টাস্ক, নোট, ফোকাস টাইমার, ক্যালকুলেটর, সাতটা ছোট গেম আর ভেতরে একটা সহকারী। তোমার লেখা সবকিছু ব্রাউজারের স্টোরেজেই থাকে।"
        ),
        link: { href: HUB, label: T("Open the hub", "Hub খোলো"), external: true }
      };
    }

    /* the AETHON project */
    if (/\baethon\b|personal assistant|assistant project/.test(q) && !/aethon ?lab|landing|site|website|owner|ahsanul|arifin/.test(q)) {
      return {
        text: T(
          "AETHON is a private personal assistant: it reads mail, keeps a schedule, tracks study and helps build projects — quietly, on the owner's side of the screen. It isn't public, but you can ask about it by email.",
          "AETHON একটা ব্যক্তিগত সহকারী — মেইল পড়ে, রুটিন রাখে, পড়াশোনা ট্র্যাক করে আর প্রজেক্ট বানাতে সাহায্য করে; চুপচাপ, মালিকের নিজের দিকের পর্দায়। এটা পাবলিক না, তবে মেইলে জিজ্ঞেস করা যায়।"
        ),
        link: {
          href: "mailto:" + EMAIL,
          label: T("Ask about AETHON", "AETHON নিয়ে জিজ্ঞেস করো")
        }
      };
    }

    /* next / roadmap */
    if (/\bnext\b|roadmap|upcoming|future|coming soon|more projects|পরবর্তী|রোডম্যাপ/.test(q)) {
      return {
        text: T(
          "More experiments, notes and small tools are on the bench. No roadmap promises — they ship when they're ready. Ideas are welcome by email.",
          "নতুন পরীক্ষা-নিরীক্ষা, নোট আর ছোট টুল বেঞ্চে চলছে। রোডম্যাপের কোনো প্রতিশ্রুতি নেই — তৈরি হলেই শিপ হবে। আইডিয়া মেইলে পাঠাতে পারো।"
        ),
        link: { href: "mailto:" + EMAIL, label: EMAIL }
      };
    }

    /* who made it / owner */
    if (/who (made|built|runs|owns|created|is behind)|owner|founder|ahsanul|arifin|কে বানিয়েছে|কে চালায়|মালিক/.test(q)) {
      return {
        text: T(
          "Aethon Lab is run by Ahsanul Arifin — a one-person workshop for software, experiments and notes. Everything here, including BetaChat and AETHON, is built and kept by him.",
          "Aethon Lab চালান Ahsanul Arifin — সফটওয়্যার, পরীক্ষা-নিরীক্ষা আর নোটের একজনের ওয়ার্কশপ। এখানকার সবকিছু, BetaChat আর AETHON-সহ, তিনি নিজেই বানান আর রক্ষণাবেক্ষণ করেন।"
        )
      };
    }

    /* the lab itself */
    if (/aethon ?lab|this (site|website|page|lab)|about|what is this|what does .* do|ল্যাব|সাইট|সম্পর্কে/.test(q)) {
      return {
        text: T(
          "Aethon Lab is the workshop of Ahsanul Arifin — software, experiments and notes, built carefully and shared as they are. One person, small tools, no noise. Base: Dhaka, BD. Method: build, test, ship.",
          "Aethon Lab হলো Ahsanul Arifin-এর ওয়ার্কশপ — সফটওয়্যার, পরীক্ষা-নিরীক্ষা আর নোট, যত্ন করে বানানো আর সোজাসুজি শেয়ার করা। একজনের ছোট টুল, বাড়তি হুজুগ নেই। ঠিকানা: ঢাকা, বাংলাদেশ। কাজের ধরন: বানাও, পরীক্ষা করো, ছাড়ো।"
        )
      };
    }

    /* location */
    if (/\bwhere\b|based|location|dhaka|কোথায়|ঠিকানা/.test(q)) {
      return {
        text: T(
          "Aethon Lab is based in Dhaka, BD.",
          "Aethon Lab-এর ঠিকানা ঢাকা, বাংলাদেশ।"
        )
      };
    }

    /* method */
    if (/method|how do you (build|work|ship)|how it works|process|build, test|কীভাবে কাজ/.test(q)) {
      return {
        text: T(
          "Build, test, ship: keep things small enough to understand, and share them without noise. No growth hacks, no tracking pixels — if something is useful it stays, if not it goes back on the bench.",
          "বানাও, পরীক্ষা করো, ছাড়ো: জিনিসগুলো এত ছোট রাখো যেন বোঝা যায়, আর হুজুগ ছাড়া শেয়ার করো। নো গ্রোথ হ্যাক, নো ট্র্যাকিং — কাজের হলে থাকে, না হলে বেঞ্চে ফিরে যায়।"
        )
      };
    }

    /* if you are a real AI / are you free */
    if (/are you (free|open source)|how much|price|cost/.test(q)) {
      return {
        text: T(
          "Everything public here is free to use — BetaChat included. There is nothing to buy and no account to create.",
          "এখানে যা পাবলিক সবই ফ্রি — BetaChat-সহ। কেনার কিছু নেই, অ্যাকাউন্টও বানাতে হয় না।"
        )
      };
    }

    /* thanks / bye */
    if (/^(thanks|thank you|thx|cheers|ধন্যবাদ|থ্যাংকস)/.test(q)) {
      return { text: T("You're welcome.", "স্বাগতম। আর কিছু লাগলে বলো।") };
    }
    if (/^(bye|goodbye|see you|শুভরাত্রি|বিদায়)/.test(q)) {
      return {
        text: T("Goodbye — the inbox is open if you need anything.", "বিদায় — দরকার হলে মেইল করো।"),
        link: { href: "mailto:" + EMAIL, label: EMAIL }
      };
    }

    /* work / projects */
    if (/\bwork\b|projects?|portfolio|what do you (make|build)|what have you built|কাজ|প্রজেক্ট|কি কি বানান/.test(q)) {
      scrollToId("work");
      return {
        text: T(
          "Selected work:\n01 BetaChat — a free real-time chat app (live, in beta)\n02 AETHON — a private personal assistant (running)\n03 AETHON Hub — a study and daily-work hub (live)\nMore detail on the full work page.",
          "নির্বাচিত কাজ:\n01 BetaChat — ফ্রি রিয়েল-টাইম চ্যাট অ্যাপ (লাইভ, বেটা)\n02 AETHON — ব্যক্তিগত সহকারী (চলছে)\n03 AETHON Hub — পড়াশোনা ও কাজের হাব (লাইভ)\nপুরো কাজের পাতায় বিস্তারিত আছে।"
        ),
        link: { href: "/work.html", label: T("Full work page", "পুরো কাজের পাতা") }
      };
    }

    /* greeting (whole message only) */
    if (/^(hi|hey|hello|yo|salam|assalamu|assalamualaikum|হাই|হ্যালো|হেই|সালাম|আসসালামু)[\s!.,।]*$/.test(q)) {
      return {
        text: T(
          "Hello. I'm AETHON AI, the in-browser assistant of Aethon Lab. Ask me about the projects, the lab, or how to get in touch.",
          "হ্যালো! আমি AETHON AI — Aethon Lab-এর সহকারী। প্রজেক্ট, ল্যাব বা যোগাযোগ নিয়ে যা জানতে চাও জিজ্ঞেস করো।"
        )
      };
    }

    /* fallback */
    return {
      text: T(
        "I only know what's on this site, so I can't answer that one. Try asking about BetaChat, AETHON, the AETHON Hub, the lab or contact — or read the notes, or write to hello@aethonlab.cv.",
        "আমি শুধু এই সাইটের কথা জানি, তাই ওটার উত্তর দিতে পারছি না। BetaChat, AETHON, AETHON Hub, ল্যাব বা যোগাযোগ নিয়ে জিজ্ঞেস করো — অথবা Notes পড়ো, বা hello@aethonlab.cv-তে মেইল করো।"
      ),
      link: { href: "mailto:" + EMAIL, label: EMAIL }
    };
  }

  /* expose for tests and for future integrations */
  window.AethonAI = {
    open: function () { openPanel(null); },
    close: closePanel,
    ask: submit,
    handle: brain
  };
})();
