# 💊 MEDgama - Gestão Inteligente & Segura de Medicamentos, Farmácia e Consultas

**MEDgama** é um ecossistema completo para gestão farmacêutica pessoal e acompanhamento de saúde contínua, desenvolvido em **React Native com Expo SDK 52 e TypeScript**, com suporte nativo a **Android** (APK direto e Google Play AAB) e **Web** (PWA responsivo pronto para Vercel/Netlify).

O aplicativo une precisão de horários, controle de estoque para tratamentos contínuos e do SUS, sincronização em nuvem e blindagem de segurança para proteção de dados sensíveis.

---

## 🌟 Principais Funcionalidades

### 1. ⏰ Horários Inteligentes & Doses Diárias
- **Cálculo automático de horários a partir da primeira dose**: Defina o horário inicial (ex.: `09:30`) e selecione o intervalo (`24h / 1x ao dia`, `12 em 12h`, `8 em 8h`, `6 em 6h`) para preencher automaticamente todo o ciclo de 24 horas (ex.: `09:30`, `17:30`, `01:30`).
- **Recálculo adaptativo de horários**: Ao marcar uma dose tomada com adiantamento ou atraso significativo, o app oferece o recálculo automático dos próximos horários do dia com base na hora real da ingestão.
- **Histórico detalhado**: Acompanhe o cumprimento do tratamento com registro de status (*Tomado no horário*, *Tomado com atraso*, *Pulado*).

### 2. 🏥 Controle de Farmácia & Tratamentos Contínuos (SUS e Convênio)
- **Módulo dedicado para tratamentos de uso prolongado** (Diabetes, Hipertensão, PrEP/PEP, Cardiovasculares, etc.).
- **Identificação da origem do medicamento**:
  - 🏛️ Farmácia do SUS (UBS / Posto de Saúde)
  - 🏷️ Farmácia Popular
  - 💳 Compra Particular
- **Controle de ciclos de retirada**: Acompanhe as datas da última retirada e a previsão da próxima recarga (ciclos de 30, 60 ou 90 dias).
- **Projeção de esgotamento de estoque**: Cálculo automático de quantos dias de medicamento restam e a data estimada em que o estoque acabará.
- **Alertas preventivos**: Notificações automáticas antes do estoque zerar ou quando a data de retirada no SUS estiver próxima.

### 3. 📅 Agenda de Consultas e Exames
- **Controle unificado de saúde**: Cadastre consultas médicas e exames laboratoriais/imagem.
- **Instruções e preparo prévio**: Campos para anotações essenciais (jejum obrigatório, exames anteriores, levar cartão do SUS ou pedido médico).
- **Notificações duplas de antecedência**: Lembretes automáticos 24 horas antes e 2 horas antes do agendamento.
- **Acesso rápido na tela inicial**: Próximas consultas e exames em destaque.

### 4. ☁️ Autenticação, Sincronização & Migração Sem Perda de Dados
- **Login flexível**: Suporte a E-mail/Senha, Conexão com Google (OAuth), Recuperação de Senha e **Modo Convidado Offline**.
- **Migração automática transparente**: Usuários que já utilizavam o app localmente têm seus medicamentos, doses e históricos migrados automaticamente para a conta na nuvem no primeiro login, sem qualquer perda de dados.
- **Multiplataforma**: Acesse os mesmos dados no celular Android ou no navegador do computador.

### 5. 🛡️ Segurança de Nível Médico (LGPD & HIPAA)
- **Integridade Criptográfica (Anti-Tampering)**: Assinatura de integridade com hashes SHA-256 em todas as operações de persistência local.
- **PIN de Segurança de 4 Dígitos**: Bloqueio de tela com proteção contra ataques de força bruta (bloqueio temporário após 5 tentativas incorretas).
- **Sanitização de Entradas (Anti-XSS / Anti-Injection)**: Higienização contra scripts maliciosos e buffer overflows em todos os campos.
- **Bloqueio de Extração Física via USB (`allowBackup: false`)**: Protege contra extração não autorizada via `adb backup`.
- **Comunicação Segura Forçada (`usesCleartextTraffic: false`)**: Tráfego HTTPS obrigatório contra interceptações MITM.

---

## 🛠️ Tecnologias Utilizadas

- **Framework**: [React Native](https://reactnative.dev/) com [Expo SDK 52](https://expo.dev/)
- **Linguagem**: [TypeScript](https://www.typescriptlang.org/)
- **Banco de Dados & Autenticação**: [Supabase](https://supabase.com/) (`@supabase/supabase-js`)
- **Armazenamento Local**: `@react-native-async-storage/async-storage` com camada criptográfica
- **Criptografia & Hashing**: `expo-crypto`
- **Notificações Nativas**: `expo-notifications`
- **Ícones**: `@expo/vector-icons` (MaterialCommunityIcons)

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- [Node.js](https://nodejs.org/) versão 18 ou superior
- Gerenciador de pacotes `npm`

### 1. Instalar as Dependências
```bash
npm install
```

### 2. Configurar Variáveis de Ambiente
Copie o arquivo `.env.example` para `.env` e preencha com as credenciais do seu projeto Supabase:
```env
EXPO_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
```
> *Nota: O aplicativo conta com modo de contingência automático (Guest/Offline fallback), funcionando perfeitamente mesmo sem conexão ativa com o Supabase.*

### 3. Rodar no Navegador (Web)
```bash
npm run web
```
Ou no Windows, execute:
```cmd
iniciar-web.bat
```

### 4. Rodar com Expo CLI (Mobile / Expo Go)
```bash
npm start
```

---

## 📱 Geração de APK (Android Direto) e Publicação

### Gerar APK Instalável para Android
O projeto está configurado com o **EAS Build** para compilação em nuvem sem necessidade do Android Studio instalado:
```bash
npm run build:apk
```
Ou dê dois cliques no arquivo:
```cmd
gerar-apk.bat
```
Ao final da compilação, o terminal gerará um link de download e um **QR Code** para baixar e instalar o arquivo `.apk` diretamente no seu celular Android.

### Gerar Pacote para Google Play Store (.aab)
```bash
npm run build:aab
```
Ou dê dois cliques no arquivo:
```cmd
gerar-aab-google-play.bat
```
O arquivo `.aab` gerado está pronto para envio no painel do [Google Play Console](https://play.google.com/console).

---

## 🗄️ Esquema do Banco de Dados (Supabase SQL)

Caso configure um projeto próprio no Supabase, execute o script SQL abaixo no **SQL Editor** do Supabase:

```sql
-- 1. Tabela de Medicamentos
CREATE TABLE IF NOT EXISTS public.medicines (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  form TEXT NOT NULL,
  frequency TEXT NOT NULL,
  times JSONB NOT NULL DEFAULT '[]'::jsonb,
  first_dose_time TEXT,
  frequency_interval_hours NUMERIC,
  stock_current NUMERIC NOT NULL DEFAULT 0,
  stock_minimum NUMERIC NOT NULL DEFAULT 0,
  dose_quantity NUMERIC NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'comprimido(s)',
  notes TEXT,
  is_continuous_treatment BOOLEAN DEFAULT FALSE,
  medicine_origin TEXT DEFAULT 'particular',
  last_dispensed_date TEXT,
  dispense_cycle_days NUMERIC,
  next_dispense_date TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabela de Registros de Doses
CREATE TABLE IF NOT EXISTS public.dose_records (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  medicine_id TEXT REFERENCES public.medicines(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  scheduled_time TEXT NOT NULL,
  scheduled_date TEXT NOT NULL,
  taken_at TEXT,
  status TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Tabela de Histórico de Estoque
CREATE TABLE IF NOT EXISTS public.stock_logs (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  medicine_id TEXT REFERENCES public.medicines(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  type TEXT NOT NULL,
  quantity NUMERIC NOT NULL,
  previous_stock NUMERIC NOT NULL,
  new_stock NUMERIC NOT NULL,
  date TEXT NOT NULL,
  notes TEXT
);

-- 4. Tabela de Consultas e Exames (Agenda)
CREATE TABLE IF NOT EXISTS public.appointments (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'consulta' ou 'exame'
  title TEXT NOT NULL,
  doctor_or_facility TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  location TEXT,
  preparation_notes TEXT,
  notify_24h BOOLEAN DEFAULT TRUE,
  notify_2h BOOLEAN DEFAULT TRUE,
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Habilitar Row Level Security (RLS)
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dose_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Políticas de Acesso (cada usuário só acessa seus próprios dados)
CREATE POLICY "Acesso individual medicamentos" ON public.medicines
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Acesso individual doses" ON public.dose_records
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Acesso individual logs" ON public.stock_logs
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Acesso individual agenda" ON public.appointments
  FOR ALL USING (auth.uid() = user_id);

-- Migração opcional para frequências periódicas (semanal, mensal, trimestral)
ALTER TABLE public.medicines ADD COLUMN IF NOT EXISTS frequency TEXT DEFAULT 'daily';
ALTER TABLE public.medicines ADD COLUMN IF NOT EXISTS start_date TEXT;
```

---

## 🔒 Licença e Privacidade

O **MEDgama** foi projetado para garantir a total soberania do usuário sobre seus dados médicos. Nenhum dado é vendido ou compartilhado com terceiros.
