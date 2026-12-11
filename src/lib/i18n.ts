// Simple i18n system with PT-BR and EN support

export type Locale = "pt" | "en";

export const translations = {
  pt: {
    // Title screen
    "title.welcome": "Sunset Park",
    "title.subtitle": "Puzzle de plataforma co-op grátis para 2 a 8 amigos",
    "title.tagline": "Peguem a chave, abram a porta e entrem juntos.",
    "title.nickname": "Apelido",
    "title.createRoom": "Criar sala",
    "title.joinRoom": "Código da sala",
    "title.join": "Entrar",
    "title.or": "ou",
    "title.signIn": "Entrar com email",
    "title.sunsetPass": "Sunset Pass",
    "title.warmUpSolo": "Aquecer no solo",
    "title.warmUpSoloHint": "Experimente sozinho — sem conta",

    // Lobby
    "lobby.waiting": "Esperando jogadores...",
    "lobby.host": "Anfitrião",
    "lobby.ready": "Pronto",
    "lobby.start": "Começar",
    "lobby.needsPlayers": "Precisa de 2 jogadores",
    "lobby.pickLevel": "Escolher fase",
    "lobby.pickOrRandom": "Escolha uma fase ou aperte Aleatória.",
    "lobby.waitingHostPick": "Esperando {host} escolher a fase…",
    "lobby.waitingHostStart": "Esperando {host} começar",
    "lobby.waitingFriends": "Esperando amigos ({count}/8)",
    "lobby.random": "Aleatória",
    "lobby.invite": "Convidar",
    "lobby.copyLink": "Copiar link do convite",
    "lobby.linkCopied": "Link copiado!",
    "lobby.shareWhatsApp": "Compartilhar no WhatsApp",
    "lobby.playerLeft": "{nick} saiu da sala",
    "lobby.reconnecting": "reconectando…",
    "lobby.changeCowboy": "← → trocar cowboy",
    "lobby.waitingReconnect": "Aguardando {nick} reconectar... ({seconds}s)",
    "lobby.backToLobby": "Voltar ao lobby",

    // Game
    "game.restart": "R — Reiniciar",
    "game.mute": "M — Som",
    "game.exit": "Esc — Sair",
    "game.level": "Fase",
    "game.time": "Tempo",
    "game.bestTime": "Recorde",
    "game.playWithFriend": "Jogar com um amigo",
    "game.tryAgain": "Tentar de novo",
    "game.deathMessage": "Mas sabe o quê? Este jogo é melhor com amigos!",
    "game.move": "Mover",
    "game.jump": "Pular",
    "game.close": "Fechar",
    "game.niceWork": "Bom trabalho!",
    "game.realAdventure": "Mas a verdadeira aventura precisa de amigos.",
    "game.coopPuzzles": "65 fases de quebra-cabeças cooperativos esperam—convide alguém para jogar junto!",
    "game.soloWarmup": "Feito para 2 a 8 amigos - isto é o aquecimento",
    "game.playWithFriendLink": "Jogar com um amigo",

    // Sunset Pass
    "pass.title": "Sunset Pass",
    "pass.price": "R$ 14,90",
    "pass.priceUsd": "US$ 3,99",
    "pass.description": "Chapéus exclusivos, cores extras, rastro de poeira, selo de apoiador e número de Fundador",
    "pass.features.hats": "3 chapéus exclusivos",
    "pass.features.colors": "Cores ouro e prata",
    "pass.features.trail": "Rastro de poeira",
    "pass.features.badge": "Selo de apoiador",
    "pass.features.founderNumber": "Número de Fundador",
    "pass.buy": "Comprar via Pix",
    "pass.buyCard": "Comprar com cartão",
    "pass.banner": "Pacote Fundador: chapéus, cores ouro e um número de Fundador",
    "pass.bannerPrice": "R$ 14,90 / US$ 3,99",
    "pass.bannerDeadline": "até 20/12",
    "pass.support": "Apoiar",
    "pass.enjoying": "Gostando? Apoie o jogo →",
    "pass.wantHat": "Quer um chapéu? →",
    "pass.paymentMethod": "Forma de pagamento",
    "pass.paymentPix": "Pix (R$ 14,90)",
    "pass.paymentCard": "Cartão internacional (US$ 3,99)",
    "pass.paymentCardOnly": "Pagamento com cartão (cobrado em dólar, US$ 3,99)",
    "pass.alreadyOwned": "Você já possui o Sunset Pass!",
    "pass.disabled": "Pagamentos desabilitados",
    "pass.processorAbacate": "Pagamento único via Pix • Processado por Abacate Pay",
    "pass.processorStripe": "Pagamento único com cartão • Processado por Stripe",

    // Auth
    "auth.signIn": "Entrar",
    "auth.email": "Email",
    "auth.sendLink": "Enviar link de acesso",
    "auth.checkEmail": "Verifique seu email!",
    "auth.linkSent": "Enviamos um link de acesso para o seu email. Clique nele para entrar.",
    "auth.signOut": "Sair",
    "auth.tooMany": "Muitos pedidos. Tente de novo em alguns minutos.",
    "auth.unavailable": "O login está fora do ar no momento.",
    "auth.failed": "Não foi possível enviar o link.",

    // Legal footer
    "footer.company": "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
    "footer.cnpj": "CNPJ 59.161.274/0001-05",
    "footer.terms": "Termos de Uso",
    "footer.privacy": "Política de Privacidade",
    "footer.contact": "Contato",

    // Errors
    "error.invalidToken": "Link inválido ou expirado",
    "error.expiredToken": "Link expirado",
    "error.playerNotFound": "Jogador não encontrado",
    "error.generic": "Algo deu errado",
  },
  en: {
    // Title screen
    "title.welcome": "Sunset Park",
    "title.subtitle": "Free co-op puzzle platformer for 2 to 8 friends",
    "title.tagline": "Grab the key, open the door and walk in together.",
    "title.nickname": "Nickname",
    "title.createRoom": "Create room",
    "title.joinRoom": "Room code",
    "title.join": "Join",
    "title.or": "or",
    "title.signIn": "Sign in with email",
    "title.sunsetPass": "Sunset Pass",
    "title.warmUpSolo": "Warm up solo",
    "title.warmUpSoloHint": "Try it alone first—no account needed",

    // Lobby
    "lobby.waiting": "Waiting for players...",
    "lobby.host": "Host",
    "lobby.ready": "Ready",
    "lobby.start": "Start",
    "lobby.needsPlayers": "Needs 2 players",
    "lobby.pickLevel": "Pick level",
    "lobby.pickOrRandom": "Pick a level or press Random.",
    "lobby.waitingHostPick": "Waiting for {host} to pick a level…",
    "lobby.waitingHostStart": "Waiting for {host} to start",
    "lobby.waitingFriends": "Waiting for friends ({count}/8)",
    "lobby.random": "Random",
    "lobby.invite": "Invite",
    "lobby.copyLink": "Copy invite link",
    "lobby.linkCopied": "Link copied!",
    "lobby.shareWhatsApp": "Share on WhatsApp",
    "lobby.playerLeft": "{nick} left the room",
    "lobby.reconnecting": "reconnecting…",
    "lobby.changeCowboy": "← → change cowboy",
    "lobby.waitingReconnect": "Waiting for {nick} to reconnect... ({seconds}s)",
    "lobby.backToLobby": "Back to lobby",

    // Game
    "game.restart": "R — Restart",
    "game.mute": "M — Sound",
    "game.exit": "Esc — Exit",
    "game.level": "Level",
    "game.time": "Time",
    "game.bestTime": "Best time",
    "game.playWithFriend": "Play with a friend",
    "game.tryAgain": "Try again",
    "game.deathMessage": "But you know what? This game is better with friends!",
    "game.move": "Move",
    "game.jump": "Jump",
    "game.close": "Close",
    "game.niceWork": "Nice work!",
    "game.realAdventure": "But the real adventure needs friends.",
    "game.coopPuzzles": "65 levels of co-op puzzles await—invite someone to play together!",
    "game.soloWarmup": "Built for 2 to 8 friends - this is the warm-up",
    "game.playWithFriendLink": "Play with a friend",

    // Sunset Pass
    "pass.title": "Sunset Pass",
    "pass.price": "US$ 3.99",
    "pass.priceUsd": "US$ 3.99",
    "pass.description": "Exclusive hats, extra colors, dust trail, supporter badge and Founder number",
    "pass.features.hats": "3 exclusive hats",
    "pass.features.colors": "Gold and silver colors",
    "pass.features.trail": "Dust trail",
    "pass.features.badge": "Supporter badge",
    "pass.features.founderNumber": "Founder number",
    "pass.buy": "Buy via Pix",
    "pass.buyCard": "Buy with card",
    "pass.banner": "Founder Pack: hats, gold colors and a Founder number",
    "pass.bannerPrice": "R$14.90 / US$3.99",
    "pass.bannerDeadline": "until 20/12",
    "pass.support": "Support",
    "pass.enjoying": "Enjoying it? Support the game →",
    "pass.wantHat": "Want a hat? →",
    "pass.paymentMethod": "Payment method",
    "pass.paymentPix": "Pix (R$ 14.90)",
    "pass.paymentCard": "International card (US$ 3.99)",
    "pass.paymentCardOnly": "Card payment (charged in USD, US$ 3.99)",
    "pass.alreadyOwned": "You already own the Sunset Pass!",
    "pass.disabled": "Payments disabled",
    "pass.processorAbacate": "One-time payment via Pix • Processed by Abacate Pay",
    "pass.processorStripe": "One-time card payment • Processed by Stripe",

    // Auth
    "auth.signIn": "Sign In",
    "auth.email": "Email",
    "auth.sendLink": "Send sign-in link",
    "auth.checkEmail": "Check your email!",
    "auth.linkSent": "We sent a sign-in link to your email. Click it to sign in.",
    "auth.signOut": "Sign Out",
    "auth.tooMany": "Too many requests. Try again in a few minutes.",
    "auth.unavailable": "Sign-in is unavailable right now.",
    "auth.failed": "Could not send the sign-in link.",

    // Legal footer
    "footer.company": "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
    "footer.cnpj": "CNPJ 59.161.274/0001-05",
    "footer.terms": "Terms of Use",
    "footer.privacy": "Privacy Policy",
    "footer.contact": "Contact",

    // Errors
    "error.invalidToken": "Invalid or expired link",
    "error.expiredToken": "Expired link",
    "error.playerNotFound": "Player not found",
    "error.generic": "Something went wrong",
  },
} as const;

// Server-safe: always returns "en" for SSR
export function detectLocale(): Locale {
  return "en";
}

// Client-only: call in useEffect to detect actual locale
export function detectClientLocale(): Locale {
  if (typeof navigator !== "undefined" && navigator.language) {
    if (navigator.language.toLowerCase().startsWith("pt")) {
      return "pt";
    }
  }
  return "en";
}

export function t(
  key: keyof (typeof translations)["pt"],
  locale: Locale = "en",
  vars?: Record<string, string | number>,
): string {
  let out: string = translations[locale][key] || translations.en[key] || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}
