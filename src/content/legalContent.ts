export type LegalDocKey = 'terms' | 'privacy';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  key: LegalDocKey;
  title: string;
  eyebrow: string;
  updatedAt: string;
  version: string;
  intro: string;
  sections: LegalSection[];
}

export const TERMS_OF_USE: LegalDocumentContent = {
  key: 'terms',
  eyebrow: 'ALFA ABSOLUTE • DOCUMENTO LEGAL',
  title: 'Termos de Uso — Alfa Absolute',
  updatedAt: '04 de dezembro de 2026',
  version: '1.0',
  intro:
    'Bem-vindo à Alfa Absolute (https://alfa-absolute.vercel.app/). Ao acessar, cadastrar-se ou efetuar login nesta plataforma, você declara ter lido, compreendido e aceito integralmente estes Termos de Uso e a nossa Política de Privacidade. Caso não concorde com qualquer disposição, interrompa imediatamente o uso do site.',
  sections: [
    {
      heading: '1. Identificação do Responsável',
      paragraphs: [
        'A plataforma é mantida e operada por AlfaAbsolute, disponibilizando contato direto exclusivamente por meio do canal oficial de WhatsApp informado na plataforma e do e-mail dhiogofrutuoso294@gmail.com para assuntos de privacidade e notificações formais.',
      ],
    },
    {
      heading: '2. Objeto da Plataforma',
      paragraphs: [
        'A Alfa Absolute disponibiliza um catálogo digital de produtos, ofertas, combos, ferramenta de montagem de sacola de interesse e informações comerciais. Os valores, descontos, descrições, imagens, prazos de ofertas e disponibilidade exibidos no site possuem caráter informativo e podem ser alterados, pausados, esgotados ou encerrados a qualquer momento, sem aviso prévio, antes da confirmação efetiva da negociação pelo canal oficial de WhatsApp. A adição de itens à sacola de interesse não reserva estoque nem conclui compra automática.',
      ],
    },
    {
      heading: '3. Cadastro, Acesso e Responsabilidade pela Conta',
      paragraphs: [
        '3.1. Para utilizar áreas restritas ou manter sua conta autenticada, o usuário deve fornecer nome de usuário, e-mail válido e senha, declarando ter capacidade civil plena (maior de 18 anos ou devidamente representado/assistido por responsável legal).',
        '3.2. Ausência de recuperação automatizada de conta: O usuário reconhece e concorda que a plataforma não oferece sistema automatizado de recuperação de senha ou redefinição de conta. A guarda, memorização e sigilo das credenciais de acesso (e-mail e senha) são de responsabilidade exclusiva do usuário.',
        '3.3. Sessão persistente: Por conveniência, o acesso permanece conectado no dispositivo utilizado até que o usuário realize o encerramento manual da sessão (logout) ou limpe os dados do navegador. Recomenda-se não efetuar login em dispositivos públicos ou compartilhados.',
        '3.4. O usuário é integralmente responsável por toda atividade executada a partir de sua conta e compromete-se a não compartilhar suas credenciais com terceiros.',
      ],
    },
    {
      heading: '4. Condutas Proibidas, Segurança e Bloqueio de Contas',
      paragraphs: [
        'É expressamente proibido ao usuário:',
      ],
      bullets: [
        'a) Tentar burlar mecanismos de autenticação, controle de acesso, Google reCAPTCHA, limites de requisições (rate limit) ou acessar áreas administrativas sem autorização;',
        'b) Utilizar robôs, scrapers, scripts automatizados ou realizar ataques de força bruta, negação de serviço (DoS/DDoS), injeção de código ou coleta indevida de dados;',
        'c) Cadastrar dados falsos, ofensivos, ilícitos ou que violem direitos de terceiros;',
        'd) Reproduzir, copiar, redistribuir ou explorar comercialmente o código-fonte, layout, marcas, textos ou imagens do site sem autorização prévia por escrito.',
      ],
    },
    {
      heading: 'Consequências do Descumprimento',
      paragraphs: [
        'O descumprimento sujeitará o infrator ao bloqueio, suspensão ou exclusão imediata da conta, revogação instantânea de sessões ativas e responsabilização civil e criminal nos termos da legislação brasileira.',
      ],
    },
    {
      heading: '5. Ofertas, Combos, Expiração e Imagens',
      paragraphs: [
        '5.1. Ofertas e combos são válidos enquanto estiverem visíveis e dentro de eventual prazo de validade indicado na plataforma, sempre sujeitos à disponibilidade de estoque.',
        '5.2. As imagens apresentadas têm caráter ilustrativo e podem apresentar pequenas variações de cor ou tonalidade conforme a tela do dispositivo do usuário.',
        '5.3. Em caso de erro evidente e grosseiro de digitação de preço, cálculo de desconto ou descrição, a Alfa Absolute reserva-se o direito de corrigir a informação e cancelar eventual tratativa antes da conclusão da venda, conforme entendimento consolidado da jurisprudência brasileira.',
      ],
    },
    {
      heading: '6. Canal de Contato e Ausência de Suporte Interno',
      paragraphs: [
        'A plataforma não possui sistema interno de chamados, chat ou ouvidoria. Qualquer dúvida comercial ou pedido deverá ser direcionado exclusivamente ao número oficial de WhatsApp disponibilizado no site. O uso do WhatsApp está sujeito também aos termos e políticas da Meta Platforms, Inc.',
      ],
    },
    {
      heading: '7. Propriedade Intelectual',
      paragraphs: [
        'Todos os direitos sobre a marca Alfa Absolute, código, design, logotipos, catálogos e conteúdos publicados pertencem ao operador da plataforma ou a seus respectivos licenciantes, protegidos pela Lei de Direitos Autorais (Lei nº 9.610/1998) e pela Lei de Propriedade Industrial (Lei nº 9.279/1996).',
      ],
    },
    {
      heading: '8. Disponibilidade e Limitação de Responsabilidade',
      paragraphs: [
        '8.1. Empregamos boas práticas técnicas e de segurança da informação, porém não garantimos disponibilidade ininterrupta do site, podendo ocorrer manutenções técnicas, falhas de provedores de hospedagem, banco de dados ou conexões de internet.',
        '8.2. Na máxima extensão permitida pela lei brasileira, a Alfa Absolute não se responsabiliza por danos indiretos, lucros cessantes, perda de acesso causada pelo esquecimento de credenciais pelo usuário ou prejuízos decorrentes de dispositivos infectados, redes inseguras ou uso indevido de sessões mantidas abertas em aparelhos de terceiros.',
      ],
    },
    {
      heading: '9. Alterações dos Termos',
      paragraphs: [
        'Estes Termos podem ser atualizados a qualquer tempo. A versão vigente estará sempre disponível no site, sendo solicitado novo aceite no acesso caso ocorram alterações relevantes.',
      ],
    },
    {
      heading: '10. Legislação Aplicável e Foro',
      paragraphs: [
        'Estes Termos são regidos pelas leis da República Federativa do Brasil, ficando eleito o foro competente nos termos da legislação brasileira, ressalvado o foro de domicílio do consumidor quando aplicável o Código de Defesa do Consumidor.',
      ],
    },
  ],
};

export const PRIVACY_POLICY: LegalDocumentContent = {
  key: 'privacy',
  eyebrow: 'ALFA ABSOLUTE • LGPD & PRIVACIDADE',
  title: 'Política de Privacidade — Alfa Absolute',
  updatedAt: '04 de dezembro de 2026',
  version: '1.0',
  intro:
    'Esta Política de Privacidade explica como a Alfa Absolute (https://alfa-absolute.vercel.app/) coleta, utiliza, armazena e protege seus dados pessoais, em conformidade com a Lei Geral de Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018) e o Marco Civil da Internet (Lei nº 12.965/2014).',
  sections: [
    {
      heading: '1. Controlador dos Dados',
      paragraphs: [
        'O controlador responsável pelo tratamento dos dados pessoais é AlfaAbsolute, com canal de atendimento para exercício de direitos dos titulares pelo e-mail dhiogofrutuoso294@gmail.com ou pelo canal oficial de WhatsApp informado na plataforma.',
      ],
    },
    {
      heading: '2. Dados Pessoais Coletados',
      paragraphs: [
        'Coletamos apenas os dados estritamente necessários ao funcionamento seguro da plataforma:',
      ],
      bullets: [
        'Dados cadastrais: nome de usuário (username), endereço de e-mail e senha (armazenada exclusivamente em formato criptográfico irreversível — hash).',
        'Registros de consentimento: data, hora e versão dos Termos de Uso e Política de Privacidade aceitos no cadastro e no login.',
        'Dados técnicos e de segurança: cookies estritamente necessários de autenticação persistente (HttpOnly), status da conta e registros de segurança (incluindo endereço IP e metadados técnicos de requisição para prevenção a fraudes, bloqueio de ataques de força bruta e cumprimento do art. 15 do Marco Civil da Internet).',
        'Métricas agregadas e anonimizadas: contagem de visitas às páginas públicas utilizando identificador técnico anonimizado (hash diário não reversível) e contagem agregada de cliques em botões de interesse/WhatsApp por produto, sem rastreamento comportamental individual ou publicidade direcionada.',
        'Armazenamento local funcional: itens adicionados à sacola de interesse são salvos exclusivamente no navegador do próprio usuário (localStorage) para preservar sua seleção durante a navegação.',
      ],
    },
    {
      heading: '3. Google reCAPTCHA v3',
      paragraphs: [
        'Para proteger os formulários de login e registro contra bots, spam e abusos automatizados, utilizamos o Google reCAPTCHA v3, fornecido pela Google LLC. O reCAPTCHA analisa informações de hardware e software (como interações na página, endereço IP e dados do dispositivo) para atribuir uma pontuação de risco. O uso está sujeito à Política de Privacidade (https://policies.google.com/privacy) e aos Termos de Serviço (https://policies.google.com/terms) do Google.',
      ],
    },
    {
      heading: '4. Finalidades e Bases Legais (LGPD)',
      paragraphs: ['Tratamos seus dados com fundamento nas seguintes bases legais:'],
      bullets: [
        'Execução de contrato e procedimentos preliminares (art. 7º, V): criação de conta, autenticação, manutenção da sessão e funcionamento da vitrine/sacola.',
        'Cumprimento de obrigação legal ou regulatória (art. 7º, II): guarda de registros de acesso conforme o Marco Civil da Internet e comprovação de consentimento.',
        'Legítimo interesse e prevenção à fraude/segurança (art. 7º, IX e art. 11, II, g): proteção contra invasões, força bruta, bots (reCAPTCHA v3), bloqueio de contas abusivas e métricas agregadas e anonimizadas de visitas e interesse em produtos.',
        'Consentimento (art. 7º, I): manifestado de forma livre e inequívoca no aceite desta Política.',
      ],
    },
    {
      heading: '5. Cookies Utilizados',
      paragraphs: ['Utilizamos exclusivamente cookies estritamente necessários para:'],
      bullets: [
        'Manter sua sessão autenticada de forma segura (HttpOnly, Secure e SameSite);',
        'Viabilizar a proteção anti-bot do Google reCAPTCHA v3.',
      ],
    },
    {
      heading: 'Ausência de Cookies Publicitários',
      paragraphs: [
        'Não utilizamos cookies de publicidade de terceiros nem vendemos dados pessoais.',
      ],
    },
    {
      heading: '6. Compartilhamento e Transferência Internacional de Dados',
      paragraphs: [
        'Não comercializamos seus dados pessoais. O compartilhamento ocorre apenas com operadores tecnológicos essenciais à hospedagem e segurança da aplicação:',
      ],
      bullets: [
        'Vercel Inc. (hospedagem da aplicação e funções serverless);',
        'MongoDB, Inc. (MongoDB Atlas) (armazenamento em banco de dados);',
        'Google LLC (verificação anti-bot via reCAPTCHA v3);',
        'Upstash (quando habilitado para controle de taxa de requisições anti-abuso).',
      ],
    },
    {
      heading: 'Transferência Internacional e Requisição Legal',
      paragraphs: [
        'Esses provedores podem processar dados em servidores fora do Brasil, sob padrões contratuais e técnicos de segurança compatíveis com o art. 33 da LGPD. Dados também poderão ser fornecidos mediante ordem judicial ou requisição de autoridade competente.',
      ],
    },
    {
      heading: '7. Segurança e Armazenamento',
      paragraphs: [
        'Adotamos medidas técnicas e administrativas rigorosas, incluindo criptografia em trânsito (HTTPS/TLS), hashing forte de senhas, rotação de tokens de sessão em cookies inacessíveis a scripts (HttpOnly), limitação de requisições (rate limiting), controle estrito de acesso administrativo (RBAC), validação binária de imagens e proteção contra injeção de código.',
      ],
    },
    {
      heading: '8. Prazo de Retenção',
      paragraphs: [],
      bullets: [
        'Dados de conta: mantidos enquanto a conta permanecer ativa ou até solicitação de exclusão pelo titular.',
        'Registros de acesso e segurança: mantidos pelo prazo mínimo legal de 6 (seis) meses previsto no Marco Civil da Internet, ou prazo superior quando necessário para defesa em processos ou investigação de incidentes de segurança.',
      ],
    },
    {
      heading: '9. Direitos do Titular (Art. 18 da LGPD)',
      paragraphs: ['Você pode solicitar a qualquer momento:'],
      bullets: [
        'Confirmação da existência de tratamento e acesso aos seus dados;',
        'Correção de dados incompletos, inexatos ou desatualizados;',
        'Eliminação ou anonimização de dados desnecessários ou tratados com base no consentimento;',
        'Revogação do consentimento (ciente de que isso impedirá o uso da conta autenticada);',
        'Informações sobre os operadores com os quais os dados são compartilhados.',
      ],
    },
    {
      heading: 'Canal de Solicitações',
      paragraphs: [
        'As solicitações podem ser enviadas para dhiogofrutuoso294@gmail.com (ou pelo WhatsApp oficial) e serão atendidas nos prazos legais, mediante confirmação de identidade do titular.',
      ],
    },
    {
      heading: '10. Atualizações desta Política',
      paragraphs: [
        'Podemos atualizar esta Política para refletir melhorias de segurança ou exigências legais. A versão atualizada será publicada nesta página com a respectiva data de revisão.',
      ],
    },
  ],
};

export function getLegalDocument(key: LegalDocKey): LegalDocumentContent {
  return key === 'terms' ? TERMS_OF_USE : PRIVACY_POLICY;
}
