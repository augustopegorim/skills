# 17b — Recog (anexo ao 17-scanopy)

- **Projeto:** rapid7/recog — https://github.com/rapid7/recog
- **Estrelas:** 803 (nov/2026); criado em dez/2013
- **Commit analisado:** `f1191e24332c` (2026-11-12)
- **Linguagem:** dados em XML (52 arquivos, ~3 MB em `xml/`); ferramentas em Ruby (`bin/recog_verify`, `recog_match`, `recog_standardize`…). Bibliotecas que leem os XML: Ruby `rapid7/recog-ruby`, Java `rapid7/recog-java`, Go `runZeroInc/recog-go` (confira a licença de cada uma antes de usar: são repositórios à parte).
- **Licença:** `BSD-2-Clause` — Copyright 2014-2015 Rapid7, Inc.
  **O que ela permite, em uma frase:** copiar, modificar e embutir (inclusive em sistema fechado e comercial), desde que se mantenha o aviso de copyright e o texto da licença junto do que for distribuído.
- Cópia integral: `licencas/17b-recog-LICENSE.txt` (o `LICENSE` do repositório só aponta para o `COPYING`; os dois estão no arquivo).
- **Maturidade:** alta para os dados (12+ anos, usados no Nexpose/InsightVM, Metasploit e runZero); a própria Rapid7 avisa que o código Ruby muda rápido. Cada impressão digital vem com exemplos que viram teste automático.

Por que anexo do Scanopy: o Scanopy identifica serviços por definições próprias (AGPL, não copiáveis). O Recog é a alternativa **copiável** para o mesmo problema: transformar `sysDescr`, `sysObjectID`, cabeçalho `Server:`, título HTML e banner SSH em "fabricante / produto / versão / tipo de aparelho".

---

## 1. O que o projeto faz

Recog é um banco de "impressões digitais": para cada tipo de texto que um aparelho devolve na rede (descrição SNMP, banner SSH/FTP/SMTP/Telnet, cabeçalho HTTP `Server`, `Set-Cookie`, `WWW-Authenticate`, título da página, hash do favicon, assunto/emissor de certificado, JARM de TLS, classe de fornecedor DHCP, TXT de mDNS…), há um arquivo XML com dezenas a centenas de expressões regulares. Cada expressão, quando casa, devolve campos padronizados: `os.vendor`, `os.product`, `os.version`, `hw.vendor`, `hw.product`, `hw.device` ("Printer", "Switch", "UPS", "WAP"…), `service.product`, CPE etc. A ferramenta não faz varredura: você coleta o texto e pergunta "o que é isto?".

---

## 2. Lista completa de recursos

| Recurso | O que faz | Onde está | Útil para nós? |
|---|---|---|---|
| `snmp_sysdescr.xml` (593 impressões) | sysDescr → SO/hardware/tipo | `xml/snmp_sysdescr.xml` (513 KB) | **sim** (trechos abaixo) |
| `snmp_sysobjid.xml` (43) | "sysObjectID sysDescr" → Windows/… | `xml/snmp_sysobjid.xml` (31 KB) | **sim** (inteiro abaixo) |
| `http_servers.xml` (458) | cabeçalho `Server:` | `xml/http_servers.xml` (295 KB) | **sim** (trechos) |
| `html_title.xml` (460) | `<title>` da página | `xml/html_title.xml` (210 KB) | **sim** (trechos) |
| `ssh_banners.xml` (152) | banner SSH | `xml/ssh_banners.xml` (128 KB) | **sim** (trechos) |
| `favicons.xml` | MD5 do favicon → produto | `xml/favicons.xml` (243 KB) | sim (baixar) |
| `http_cookies.xml`, `http_wwwauth.xml`, `http_xpoweredby.xml`, `http_header.x-fortisandbox-version.xml` | outros cabeçalhos HTTP | `xml/` | sim (baixar) |
| `telnet_banners.xml`, `ftp_banners.xml`, `smtp_*.xml`, `pop_banners.xml`, `imap_banners.xml`, `nntp_banners.xml` | banners de texto | `xml/` | talvez |
| `mdns_device-info_txt.xml`, `mdns_workstation_txt.xml` | TXT do mDNS (`model=`…) | `xml/` | **sim** (já lemos mDNS; baixar) |
| `dhcp_vendor_class.xml` | opção 60 do DHCP | `xml/` (49 KB) | sim, se um dia lermos DHCP |
| `x509_subjects.xml`, `x509_issuers.xml` | certificado TLS → produto | `xml/` | sim (monitor de certificado) |
| `tls_jarm.xml` | assinatura JARM | `xml/` | não agora |
| `smb_native_os.xml`, `smb_native_lm.xml` | resposta SMB | `xml/` | talvez |
| `hp_pjl_id.xml` | `@PJL INFO ID` de impressora (porta 9100) | `xml/` (19 KB) | **sim** (impressoras) |
| `rtsp_servers.xml` | câmeras (RTSP `Server`) | `xml/` | sim |
| `sip_banners.xml`, `sip_user_agents.xml`, `h323_callresp.xml` | telefonia IP | `xml/` | talvez (PABX) |
| `ntp_banners.xml`, `dns_versionbind.xml`, `ldap_searchresult.xml`, `mysql_*.xml`, `x11_banners.xml`, `rsh_resp.xml` | outros serviços | `xml/` | não agora |
| `apache_modules.xml`, `apache_os.xml`, `operating_system.xml`, `architecture.xml` | extração "utilitária" de SO/arquitetura de textos | `xml/` | talvez |
| `fingerprints.xsd` | esquema do formato | `xml/fingerprints.xsd` | sim (inteiro abaixo) |
| Identificadores padronizados | listas de nomes de campo, fabricante, produto, tipo de aparelho | `identifiers/*.txt` | **sim** (mapear para nossos tipos) |
| `cpe-remap.yaml`, `update_cpes.py` | gerar/corrigir CPE 2.3 | raiz | talvez (vulnerabilidades) |
| `bin/recog_verify` | testa todos os exemplos contra os padrões | `bin/` | ideia de teste |
| `bin/recog_match` | casa um texto contra um XML | `bin/` | ideia |
| `bin/recog_standardize`, `recog_cleanup`, `recog_export` | manutenção dos XML | `bin/` | não |

---

## 3. O formato XML, em detalhe

```
<fingerprints matches="snmp.sys_description" protocol="snmp" database_type="service" preference="0.20">
  <fingerprint pattern="REGEX" flags="REG_ICASE" certainty="1.0">
    <description>texto humano</description>
    <example campo.a="valor esperado">texto de exemplo que deve casar</example>
    <example _encoding="base64">...</example>
    <example _filename="arquivo"/>
    <param pos="0" name="hw.vendor" value="APC"/>
    <param pos="1" name="hw.product"/>
    <param pos="0" name="os.product" value="{hw.product} Firmware"/>
  </fingerprint>
</fingerprints>
```

- **`<fingerprints>`**: `matches` = identificador do banco (ex.: `snmp.sys_description`, `http_header.server`, `ssh.banner`, `html_title`; se faltar, é o nome do arquivo); `protocol` (ex. `snmp`, `http`, `ssh`); `database_type` = `service` (respostas de serviço) ou `util.os` (extração de SO de textos quaisquer); `preference` 0.0–1.0 (ordem quando se testam vários bancos; padrão 0.10; maior primeiro).
- **`<fingerprint>`** (ordem importa: **o primeiro que casa vence** dentro do arquivo — padrões genéricos ficam no fim):
  - `pattern` (obrigatório): expressão regular **Ruby**, já com escape XML (`&amp;`, `&lt;`, `&quot;`).
  - `flags` (opcional), separadas por vírgula: `REG_ICASE` (ignora maiúsc./minúsc.), `REG_DOT_NEWLINE` (o `.` casa quebra de linha), `REG_MULTILINE` (no Ruby também vira "`.` casa quebra de linha" — veja armadilhas). Contagem no commit: REG_ICASE 248, REG_DOT_NEWLINE+REG_ICASE 69, REG_MULTILINE 14, REG_DOT_NEWLINE 7, REG_ICASE+REG_MULTILINE 2.
  - `certainty` (opcional; 0.5 / 0.8 / 0.9 / 1.0): confiança.
- **`<description>`**: nome humano da impressão (bom para mostrar na tela: "APC UPS Network Card").
- **`<example>`**: texto que precisa casar; os atributos (`os.version="2.6.7"`) são os valores que a extração precisa produzir. `_encoding="base64"` para binário; `_filename="x"` lê de `xml/<nome-do-xml>/x`. **Use como teste automático no Patrimônio.**
- **`<param>`**: `pos="0"` + `value` = valor fixo; `pos="N"` (N≥1) = N-ésimo grupo de captura do `pattern`. `value` aceita **interpolação** `{outro.campo}` (inclusive campos capturados). Campos que começam com `_tmp.` servem só para interpolar e **não saem** no resultado.
- Nomes de campo padronizados: `identifiers/fields.txt` (os principais: `os.vendor/family/product/version/device/arch/build/edition/cpe23`, `hw.vendor/family/product/model/version/device/serial_number/cpe23`, `service.vendor/family/product/version/protocol/cpe23`, `host.name/domain/mac`). Tipos de aparelho (`hw.device`/`os.device`): `identifiers/device.txt` (ex.: "Printer", "Switch", "Router", "UPS", "WAP", "IP Camera", "NAS", "Firewall", "Multifunction Device"…).

**Caso especial `snmp_sysobjid.xml`:** o texto de entrada é `"<sysObjectID> <sysDescr>"` (os dois juntos com um espaço), por isso os padrões começam com `^1\.3\.6\.1\.4\.1\.311…`.

---

## 4. Como usar no Patrimônio

### 4.1 Onde encaixa
Hoje o Patrimônio decide o "tipo do aparelho" por assinaturas próprias (fabricante pelo OUI + portas + título HTTP). Com o Recog, cada texto já coletado pela mãe ganha uma segunda opinião padronizada:

| Texto que a mãe já coleta | Banco Recog |
|---|---|
| `sysDescr` de impressora/switch | `snmp_sysdescr.xml` (+ `snmp_sysobjid.xml` com `sysObjectID`) |
| título HTTP da varredura completa | `html_title.xml` |
| cabeçalho `Server:` (acrescentar à varredura completa: o mesmo GET do título) | `http_servers.xml` |
| banner da porta 22 (ler as primeiras linhas ao abrir a conexão) | `ssh_banners.xml` |
| TXT mDNS | `mdns_device-info_txt.xml` |
| porta 9100 `@PJL INFO ID` | `hp_pjl_id.xml` |

Saída: `{fabricante, produto, versão, tipo, descrição, certeza, banco}` gravada como "evidência" no aparelho encontrado; o tipo do Recog só substitui o nosso se a certeza ≥ 0.9 ou se o nosso for "desconhecido".

### 4.2 Passos (Node/Express — servidor do Patrimônio)
1. Copiar os XML escolhidos para `dados/recog/` (com o arquivo de licença ao lado e uma linha no `docs/MAPA-DO-CODIGO.md`). Se for módulo `.js` novo na raiz, entra no `COPY` do Dockerfile; os XML também precisam ser copiados no Dockerfile.
2. Ler com um parser XML **sem DTD/entidades externas** (ex.: `fast-xml-parser`, MIT, com `processEntities` só para as 5 entidades padrão; o próprio Patrimônio já rejeita DOCTYPE na guarda de arquivos — os XML do Recog não têm DOCTYPE). Carregar uma vez na inicialização.
3. Converter cada `pattern` para `RegExp` (regras em 4.4), guardar `{re, params, description, certainty}` **na ordem do arquivo**.
4. `casar(banco, texto)`: percorre em ordem; no primeiro `re.exec(texto)` que casar, monta o resultado: para cada param, `pos=0` → `value`; `pos=N` → grupo N (pular se `undefined`); depois aplica interpolação `{campo}` em todos os valores (até não mudar mais), remove `_tmp.*`. Devolve também `matched = description`.
5. **Teste** (em `zima/testes`): para cada `<example>`, conferir que casa e que cada atributo do exemplo é igual ao extraído — é o `recog_verify` reescrito. Rodar no CI: se um padrão não converteu bem, o teste acusa.
6. Limitar o texto de entrada (ex.: 4 KB) e medir tempo por padrão: regex de terceiros sobre texto vindo da rede é risco de ReDoS. Em Node não há timeout de regex; rodar o casamento num `worker_thread` com limite de tempo, ou usar o pacote `re2` (BSD-3, binding do RE2 do Google) que é linear.

### 4.3 Passos (Go — se preferir casar na mãe)
1. Embutir os XML com `//go:embed`.
2. `encoding/xml` (biblioteca padrão; não processa DTD externa).
3. Converter para RE2 (`regexp`): é **linear, sem ReDoS**, mas não aceita backreference, lookaround, grupos atômicos e quantificador possessivo. Neste commit, as buscas por `(?=`, `(?!`, `(?<=`, `(?<!`, `(?<nome>`, `\1` e possessivo real nos padrões deram **zero ocorrências** — confira de novo ao atualizar, mas hoje todos devem compilar com os ajustes de 4.4. Os que não compilarem: registrar e pular (o teste de exemplos mostra quais).
4. Alternativa pronta: `runZeroInc/recog-go` já faz isso (verifique licença e versão fixada antes de adicionar ao `go.mod`).

### 4.4 Conversão de regex Ruby → JavaScript / Go (armadilhas)
- **`^` e `$` no Ruby sempre casam em começo/fim de LINHA** (não só do texto). Para ficar igual: JS com flag `m` sempre; Go com `(?m)` sempre. Banner com duas linhas muda de resultado se esquecer.
- **`\A` / `\z` / `\Z`** (início/fim do texto; 9 e 2 ocorrências): Go aceita `\A` e `\z` (troque `\Z` por `\n?\z`). JS não tem: troque `\A` por `^` e `\z` por `$` **e** rode esse padrão sem a flag `m` (ou use `(?<![\s\S])` / `(?![\s\S])`, que o JS aceita).
- **Flags:** `REG_ICASE` → JS `i` / Go `(?i)`; `REG_DOT_NEWLINE` → JS `s` / Go `(?s)`; `REG_MULTILINE` → no Ruby é `Regexp::MULTILINE` = "ponto casa quebra de linha" → JS `s` / Go `(?s)` (**não** é o `m` do JS).
- **Modificadores embutidos** no padrão: `(?i)` (231), `(?i:` (9), `(?im:` (45), `(?m)` (24), `(?m:` (2). No Ruby, `m` embutido = dotall. Go: troque `m`→`s` dentro de `(?…)`/`(?…:`; `(?i)` igual. JS (Node ≥ 23 / V8 recente aceita só `(?i:…)`, `(?s:…)`, `(?m:…)` como grupo modificador, não `(?i)` solto): tire o `(?i)`/`(?m)` do início e transforme em flag; para os grupos `(?im:…)` no meio, troque por `(?is:…)` se a sua versão do Node aceitar, senão aplique a flag no padrão inteiro (aceitável na prática; o teste de exemplos confirma).
- **`\h`** no Ruby é dígito hexadecimal (no PCRE seria espaço horizontal): hoje 0 ocorrências; se aparecer, troque por `[0-9a-fA-F]`.
- **Classes POSIX** `[[:alpha:]]` etc.: Go aceita; JS não (troque por `[A-Za-z]`…). Hoje 0 ocorrências.
- **Escape XML**: o parser já desfaz `&amp;`/`&lt;`/`&quot;`; não desfaça de novo.
- **Unicode**: alguns exemplos têm acentos (ex. "Weidmüller"). JS: use a flag `u` só se não quebrar outros escapes (`\-` fora de classe é erro com `u`); prefira sem `u`.
- **Ordem**: nunca ordene os padrões; o primeiro que casa vence.
- **Captura ausente** (`(…)?` que não casou): não emitir o campo, em vez de gravar "undefined".

### 4.5 Esforço
Pequeno a médio: leitor + conversor + teste de exemplos ≈ 1 dia; ligar na tela de "dispositivos encontrados" ≈ 1 dia.

### 4.6 Como baixar o resto (arquivos inteiros, fixados neste commit)
`https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/<arquivo>.xml`, por exemplo:
- https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml (513 KB)
- https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml (295 KB)
- https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml (210 KB)
- https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml (128 KB)
- https://raw.githubusercontent.com/rapid7/recog/f1191e24332c51d6a3d98457f64fba8dec340784/xml/mdns_device-info_txt.xml, `.../favicons.xml`, `.../hp_pjl_id.xml`, `.../x509_subjects.xml`, `.../rtsp_servers.xml`
- Tudo: `git clone --depth 1 https://github.com/rapid7/recog && git -C recog checkout f1191e24332c` (ou baixar o zip do commit). Ao atualizar: trocar o commit, rodar o teste de exemplos, anotar no diário.

## 5. Avisos

- BSD-2-Clause: manter o aviso de copyright da Rapid7 e o texto da licença junto dos XML copiados (arquivo `licencas/17b-recog-LICENSE.txt`). Marcar se algum padrão for modificado.
- Os dados são "do mundo": `sysDescr`/banners podem ser falsificados; trate o resultado como sugestão, não como prova.
- Não há fabricantes brasileiros comuns (Intelbras, NHS, SMS, Ragtech: 0 ocorrências nos bancos verificados). Para eles, continuar com assinaturas próprias — e, se quisermos devolver ao projeto, abrir PR no formato acima.
- Os CPE (`*.cpe23`) servem para cruzar com bases de vulnerabilidade (NVD); a NVD tem termos de uso próprios.

---

## 6. Arquivos copiados (literais)

Cada bloco abaixo é cópia literal. O cabeçalho `<!-- Origem: … -->` de cada arquivo e o comentário com `#Lx-Ly` antes de cada `<fingerprint>` indicam de onde veio (permalink no commit `f1191e24332c`). Nos trechos, os comentários originais entre fingerprints foram omitidos; cada `<fingerprint>` está **inteiro**. As linhas `<?xml…?>` e `<fingerprints …>` são as do arquivo original, e o `</fingerprints>` final fecha o trecho para ele ser um XML válido. Para gravar um bloco como arquivo `.xml`, tire a 1ª linha (o comentário de origem fica antes do `<?xml…?>`, o que o XML não permite) e guarde a origem no arquivo de licença ou num comentário depois da declaração.

Tamanho no total: `fingerprints.xsd` inteiro (6,5 KB) + `snmp_sysobjid.xml` inteiro (31 KB) + trechos de `snmp_sysdescr.xml` (32 de 593 impressões), `http_servers.xml` (32 de 458), `html_title.xml` (27 de 460) e `ssh_banners.xml` (18 de 152), escolhidos pelos fabricantes que aparecem nos clientes (MikroTik, Ubiquiti, TP-Link, D-Link, HP/Aruba, Cisco, APC, impressoras Brother/Epson/HP/Kyocera/Lexmark/Ricoh/Samsung/Xerox, Windows/Linux, pfSense, Synology, Fortinet, Hikvision).

### 6.1 `xml/fingerprints.xsd` (inteiro)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/fingerprints.xsd — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<xsd:schema xmlns:xsd="http://www.w3.org/2001/XMLSchema">

  <xsd:element name="fingerprints" type="fingerprints_element"/>

  <xsd:complexType name="fingerprints_element">
    <xsd:annotation>
      <xsd:documentation xml:lang="en">
        The attributes that follow this documentation help categorize the
        fingerprint databases and contents as well as enable optimization of
        their processing.

        - matches: provides a XML fingerprint database identifier. It is
            intended to be descriptive in nature and often indicates a protocol
            and function or sub-protocol type. Examples of this would be
            'mysql.banners' vs 'mysql.errors'. If this attribute is not present
            in the XML then its value is the base filename without the file
            extension. See Recog::DB#parse_fingerprints
            This value is returned as part of any successful match.

        - protocol: indicates the name of the service or protocol
            found within the XML fingerprint database. Examples of this would
            be 'ftp', 'smtp', 'ssh', etc. Within Recog this value will be
            superseded by a 'service.protocol' attribute on a specific
            fingerprint match. See Recog::DB#parse_fingerprints
            This value has two purposes. It can be used for filtering
            ( See Recog::Nizer#match_all_db ) and is returned as part of any
            successful match.

        - database_type: indicates the type of fingerprints matches expected
            to be found within the database. These values are used by
            Recog::Nizer#match_all_db to filter matches to just the type of 
            database that is relevant to the match string.
            This value is *NOT* returned as part of successful matches.

            Current values are:

            - service: These fingerprints are intended to match banners or
              other responses from services. Fingerprint matches in 'service'
              database do not necessarily have to return 'service.' attributes
              in the match data.

            - util.os: These fingerprints are intended to be used to identify
              or extract OS related information from strings that are not
              responses to service probes. This may be used in a utility
              capacity and may provide for data enrichment via an independent
              call after a service banner match has already be made.

        - preference: indicates the relative priority/ordering that will be used
            when Recog::Nizer performs matches against multiple databases.
            'preference' is a float value that currently ranges from 0.0 to 1.0
            Higher numbers are given greater priority and will be processed
            first. If this attribute is not present in the fingerprint database
            it will be assigned the value of 'DEFAULT_FP_PREFERENCE' within
            Recog::DB which is currently 0.10

            This value is *NOT* returned as part of successful matches.

            When determining the priority of a fingerprint database the
            following criterial and rules should be used:

            - Values above 0.90 should be reserved for end user use with the
              goal of enabling them to create fingerprint databases that will
              always take priority over those included in the Recog project.

            - Values below 0.10 should be reserved for end user use with the
              goal of enabling them to create fingerprint databases that will
              always be processed after those included with the Recog project.

            - The highest level of preference should be given to those 
              fingerprint databases that have very high quality matches
              (very strict regex, accurate).

            - Priority should be given to those fingerprint databases that
              are for very common services.

            - Consideration should be given to preferring databases that will
              provide the most valuable data. For example, 'http_header.server'
              and 'http_header.cookie' may both provide matches to the same
              HTTP server response, but 'http_header.server' is more likely
              to provide the best data.

            - Values of 0.90 - 0.80 should be used for those very high quality,
              highly common services.
      </xsd:documentation>
    </xsd:annotation>
    <xsd:sequence>
      <xsd:element name="fingerprint" type="fingerprint_element" minOccurs="1" maxOccurs="unbounded"/>
    </xsd:sequence>

    <xsd:attribute name="matches" type="xsd:string" use="optional"/>
    <xsd:attribute name="protocol" type="xsd:string" use="optional"/>
    <xsd:attribute name="database_type" type="xsd:string" use="optional"/>
    <xsd:attribute name="preference" use="optional">
      <xsd:simpleType>
        <xsd:restriction base="xsd:float">
           <xsd:minInclusive value="0" />
           <xsd:maxInclusive value="1.0" />
        </xsd:restriction>
     </xsd:simpleType>
    </xsd:attribute>
  </xsd:complexType>

  <xsd:complexType name="fingerprint_element" mixed="true">
    <xsd:sequence>
      <xsd:element name="description" type="xsd:string" minOccurs="1" maxOccurs="1"/>
      <xsd:element name="example" type="example_element" minOccurs="0" maxOccurs="unbounded"/>
      <xsd:element name="param" type="param_element" minOccurs="1" maxOccurs="unbounded"/>
    </xsd:sequence>
    <xsd:attribute name="certainty" type="xsd:string" use="optional"/>
    <xsd:attribute name="pattern" type="xsd:string" use="required"/>
    <xsd:attribute name="flags" type="xsd:string" use="optional"/>
  </xsd:complexType>

  <xsd:simpleType name="encoding">
    <xsd:restriction base="xsd:string">
      <xsd:enumeration value="base64" />
    </xsd:restriction>
  </xsd:simpleType>

  <xsd:complexType name="example_element">
    <xsd:simpleContent>
      <xsd:extension base="xsd:string">
        <xsd:attribute name="_encoding" type="encoding"/>
        <xsd:attribute name="_filename" type="xsd:string"/>
        <xsd:anyAttribute processContents="skip"/>
      </xsd:extension>
    </xsd:simpleContent>
  </xsd:complexType>

  <xsd:complexType name="param_element">
    <xsd:attribute name="name" type="xsd:string" use="required"/>
    <xsd:attribute name="pos" type="xsd:integer" use="required"/>
    <xsd:attribute name="value" type="xsd:string" use="optional"/>
  </xsd:complexType>

</xsd:schema>
```

### 6.2 `xml/snmp_sysobjid.xml` (inteiro)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysobjid.xml — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<?xml version='1.0' encoding='UTF-8'?>
<fingerprints matches="snmp.sys_object_id" protocol="snmp" database_type="service">
  <!--
    SNMP fingerprint definitions for SysObjectIDs. These are matched against the value of the
    'sysObjectID' (OID 1.3.6.1.2.1.1.2) variable.
  -->

  <!--======================================================================
                              MICROSOFT
   =======================================================================-->

  <!--
      These are baseline patterns that map to sysObjectID with their associated sysDescr.
   -->

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.[23] Hardware: x86.*Software: Windows NT Version 4\.0">
    <description>Windows NT 4 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 6 Model 8 Stepping 3 AT/AT COMPATIBLE  - Software: Windows NT Version 4.0  (Build Number: 1381 Uniprocessor Free )</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 6 Model 8 Stepping 3 AT/AT COMPATIBLE  - Software: Windows NT Version 4.0  (Build Number: 1381 Uniprocessor Free )</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows NT Server"/>
    <param pos="0" name="os.version" value="4.0"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_nt:4.0"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows 2000 Version 5\.0">
    <description>Windows 2000 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 15 Model 4 Stepping 8 AT/AT COMPATIBLE - Software: Windows 2000 Version 5.0 (Build 2195 Uniprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows 2000 Server"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_2000:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows 2000 Version 5\.0">
    <description>Windows 2000 Datacenter on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 15 Model 4 Stepping 8 AT/AT COMPATIBLE - Software: Windows 2000 Version 5.0 (Build 2195 Uniprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows 2000 Datacenter Server"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_2000:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows Version 5\.2">
    <description>Windows Server 2003 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 15 Model 4 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2003"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2003:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows Version 5\.2">
    <description>Windows Server 2003 Datacenter on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 15 Model 4 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2003, Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2003:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 5\.2">
    <description>Windows Server 2003 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: AMD64 Family 15 Model 4 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 6 Model 15 Stepping 6 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2003"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2003:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: \S+64.*Software: Windows Version 5\.2">
    <description>Windows Server 2003 Datacenter on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: AMD64 Family 15 Model 4 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: Intel64 Family 6 Model 15 Stepping 6 AT/AT COMPATIBLE - Software: Windows Version 5.2 (Build 3790 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2003, Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2003:-"/>
  </fingerprint>

  <fingerprint pattern="^Microsoft Windows CE Version ([\d.]+)">
    <description>Windows CE</description>
    <example os.version="4.20">Microsoft Windows CE Version 4.20 (Build 0)</example>
    <example os.version="4.20">Microsoft Windows CE Version 4.20 (Build 1088)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows CE"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_ce:{os.version}"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows Version 6\.0 \(Build 6001">
    <description>Windows Server 2008 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows Version 6\.0 \(Build 6001">
    <description>Windows Server 2008 Datacenter on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 6\.0 \(Build 6001">
    <description>Windows Server 2008 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: \S+64.*Software: Windows Version 6\.0 \(Build 6001">
    <description>Windows Server 2008 Datacenter on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6001 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows Version 6\.0 \(Build 6002">
    <description>Windows Server 2008 SP2 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008"/>
    <param pos="0" name="os.version" value="SP2"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP2"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows Version 6\.0 \(Build 6002">
    <description>Windows Server 2008 Datacenter SP2 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 Datacenter Edition"/>
    <param pos="0" name="os.version" value="SP2"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP2"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 6\.0 \(Build 6002">
    <description>Windows Server 2008 SP2 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.version" value="SP2"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP2"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: \S+64.*Software: Windows Version 6\.0 \(Build 6002">
    <description>Windows Server 2008 Datacenter SP2 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.0 (Build 6002 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.version" value="SP2"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP2"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows Version 6\.1 \(Build 7600">
    <description>Windows Server 2008 R2 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows Version 6\.1 \(Build 7600">
    <description>Windows Server 2008 Datacenter R2 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2, Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 6\.1 \(Build 7600">
    <description>Windows Server 2008 R2 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: \S+64.*Software: Windows Version 6\.1 \(Build 7600">
    <description>Windows Server 2008 Datacenter R2 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7600 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2, Datacenter Edition"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: x86.*Software: Windows Version 6\.1 \(Build 7601">
    <description>Windows Server 2008 R2 SP1 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.version" value="SP1"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP1"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: x86.*Software: Windows Version 6\.1 \(Build 7601">
    <description>Windows Server 2008 Datacenter R2 SP1 on x86</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: x86 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2, Datacenter Edition"/>
    <param pos="0" name="os.version" value="SP1"/>
    <param pos="0" name="os.arch" value="x86"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP1"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 6\.1 \(Build 7601">
    <description>Windows Server 2008 R2 SP1 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2"/>
    <param pos="0" name="os.version" value="SP1"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP1"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.3 Hardware: \S+64.*Software: Windows Version 6\.1 \(Build 7601">
    <description>Windows Server 2008 Datacenter R2 SP1 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: AMD64 Family 16 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <example>1.3.6.1.4.1.311.1.1.3.1.3 Hardware: Intel64 Family 15 Model 2 Stepping 5 AT/AT COMPATIBLE - Software: Windows Version 6.1 (Build 7601 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2008 R2, Datacenter Edition"/>
    <param pos="0" name="os.version" value="SP1"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2008:SP1"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.311\.1\.1\.3\.1\.2 Hardware: \S+64.*Software: Windows Version 6\.2 \(Build 9200">
    <description>Windows Server 2012 on x86_64</description>
    <example>1.3.6.1.4.1.311.1.1.3.1.2 Hardware: Intel64 Family 6 Model 2 Stepping 3 AT/AT COMPATIBLE - Software: Windows Version 6.2 (Build 9200 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows Server 2012"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2012:-"/>
  </fingerprint>

  <!-- Various OIDs for Net-SNMP agents which are OS specific -->

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.1$">
    <description>Net-SNMP on hpux9</description>
    <example>1.3.6.1.4.1.8072.3.2.1</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.family" value="HP-UX"/>
    <param pos="0" name="os.product" value="HP-UX"/>
    <param pos="0" name="os.version" value="9"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:hp-ux:9"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.2$">
    <description>Net-SNMP on sunos4</description>
    <example>1.3.6.1.4.1.8072.3.2.2</example>
    <param pos="0" name="os.vendor" value="Sun"/>
    <param pos="0" name="os.family" value="Solaris"/>
    <param pos="0" name="os.product" value="Solaris"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:sun:solaris:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.3$">
    <description>Net-SNMP on solaris</description>
    <example>1.3.6.1.4.1.8072.3.2.3</example>
    <param pos="0" name="os.vendor" value="Sun"/>
    <param pos="0" name="os.family" value="Solaris"/>
    <param pos="0" name="os.product" value="Solaris"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:sun:solaris:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.4$">
    <description>Net-SNMP on osf</description>
    <example>1.3.6.1.4.1.8072.3.2.4</example>
    <param pos="0" name="os.vendor" value="DEC"/>
    <param pos="0" name="os.product" value="OSF/1"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.5$">
    <description>Net-SNMP on ultrix</description>
    <example>1.3.6.1.4.1.8072.3.2.5</example>
    <param pos="0" name="os.vendor" value="DEC"/>
    <param pos="0" name="os.product" value="Ultrix"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.6$">
    <description>Net-SNMP on hpux10</description>
    <example>1.3.6.1.4.1.8072.3.2.6</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.family" value="HP-UX"/>
    <param pos="0" name="os.product" value="HP-UX"/>
    <param pos="0" name="os.version" value="10"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:hp-ux:10"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.7$">
    <description>Net-SNMP on netbsd</description>
    <example>1.3.6.1.4.1.8072.3.2.7</example>
    <param pos="0" name="os.vendor" value="NetBSD"/>
    <param pos="0" name="os.family" value="NetBSD"/>
    <param pos="0" name="os.product" value="NetBSD"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:netbsd:netbsd:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.8$">
    <description>Net-SNMP on freebsd</description>
    <example>1.3.6.1.4.1.8072.3.2.8</example>
    <param pos="0" name="os.vendor" value="FreeBSD"/>
    <param pos="0" name="os.family" value="FreeBSD"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:freebsd:freebsd:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.9$">
    <description>Net-SNMP on irix</description>
    <example>1.3.6.1.4.1.8072.3.2.9</example>
    <param pos="0" name="os.vendor" value="SGI"/>
    <param pos="0" name="os.family" value="IRIX"/>
    <param pos="0" name="os.product" value="IRIX"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:sgi:irix:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.10$">
    <description>Net-SNMP on linux</description>
    <example>1.3.6.1.4.1.8072.3.2.10</example>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="Linux"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.11$">
    <description>Net-SNMP on bsdi</description>
    <example>1.3.6.1.4.1.8072.3.2.11</example>
    <param pos="0" name="os.vendor" value="Berkeley Software Design Inc."/>
    <param pos="0" name="os.product" value="BSD/OS"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.12$">
    <description>Net-SNMP on openbsd</description>
    <example>1.3.6.1.4.1.8072.3.2.12</example>
    <param pos="0" name="os.vendor" value="OpenBSD"/>
    <param pos="0" name="os.family" value="OpenBSD"/>
    <param pos="0" name="os.product" value="OpenBSD"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:openbsd:openbsd:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.13$">
    <description>Net-SNMP on win32</description>
    <example>1.3.6.1.4.1.8072.3.2.13</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.product" value="Windows"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.14$">
    <description>Net-SNMP on hpux11</description>
    <example>1.3.6.1.4.1.8072.3.2.14</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.family" value="HP-UX"/>
    <param pos="0" name="os.product" value="HP-UX"/>
    <param pos="0" name="os.version" value="11"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:hp-ux:11"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.15$">
    <description>Net-SNMP on aix</description>
    <example>1.3.6.1.4.1.8072.3.2.15</example>
    <param pos="0" name="os.vendor" value="IBM"/>
    <param pos="0" name="os.family" value="AIX"/>
    <param pos="0" name="os.product" value="AIX"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:ibm:aix:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.8072\.3\.2\.16$">
    <description>Net-SNMP on macosx</description>
    <example>1.3.6.1.4.1.8072.3.2.16</example>
    <param pos="0" name="os.vendor" value="Apple"/>
    <param pos="0" name="os.product" value="Mac OS X"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:apple:mac_os_x:-"/>
    <param pos="0" name="service.vendor" value="Net-SNMP"/>
    <param pos="0" name="service.product" value="SNMP Agent"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:net-snmp:net-snmp:-"/>
  </fingerprint>

  <fingerprint pattern="^1\.3\.6\.1\.4\.1\.11\.2\.3\.7\.11\.181\.21\sAruba\s(JL\d+A)\s(\d+[A-Z]?)\S+\sSwitch.+ROM\s([A-Z]+(?:\.\d+)+)">
    <description>HP Aruba Network Switch</description>
    <example hw.model="JL256A" hw.product="2930F" os.version="WC.16.01.0010">1.3.6.1.4.1.11.2.3.7.11.181.21 Aruba JL256A 2930F-48G-PoE+-4SFP+ Switch, revision WC.16.11.0004, ROM WC.16.01.0010</example>
    <param pos="0" name="os.vendor" value="Aruba Networks"/>
    <param pos="3" name="os.version"/>
    <param pos="0" name="hw.vendor" value="Aruba Networks"/>
    <param pos="2" name="hw.product"/>
    <param pos="1" name="hw.model"/>
    <param pos="0" name="hw.device" value="Switch"/>
  </fingerprint>

  <fingerprint pattern="\A1\.3\.6\.1\.4\.1\.47196\.4\.1\.1\.1\.116[ \t]+(?:Aruba|HPE[ \t]+ANW)[ \t]+([A-Z0-9][A-Z0-9-]*(?:[ \t]+[^ \t]+)*)[ \t]+(?:FL|LL)\.(\d+(?:\.\d+)+)[ \t]*\z">
    <description>HPE Aruba CX Switch</description>
    <example os.vendor="Aruba" os.family="Aruba" os.product="AOS-CX" os.device="Switch" hw.model="R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw" os.version="10.16.1040">1.3.6.1.4.1.47196.4.1.1.1.116 HPE ANW R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw FL.10.16.1040</example>
    <example hw.model="R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw" os.version="10.16.1040">1.3.6.1.4.1.47196.4.1.1.1.116 HPE&#9; ANW R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw FL.10.16.1040 &#9;</example>
    <example hw.model="R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw" os.version="10.17.2000">1.3.6.1.4.1.47196.4.1.1.1.116 HPE ANW R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw FL.10.17.2000</example>
    <example hw.model="R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw" os.version="10.16.1040">1.3.6.1.4.1.47196.4.1.1.1.116 Aruba R8S89A 6300M 24SR CL6 PoE 2p50G 2p25G Sw FL.10.16.1040</example>
    <param pos="0" name="os.vendor" value="Aruba"/>
    <param pos="0" name="os.family" value="Aruba"/>
    <param pos="0" name="os.product" value="AOS-CX"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="1" name="hw.model"/>
    <param pos="2" name="os.version"/>
  </fingerprint>

</fingerprints>```

### 6.3 `xml/snmp_sysdescr.xml` (trechos)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml (trechos; cada bloco com suas linhas) — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<?xml version='1.0' encoding='UTF-8'?>
<fingerprints matches="snmp.sys_description" protocol="snmp" database_type="service" preference="0.20">
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L679-L687 -->
  <fingerprint pattern="^APC - (\d+-port IP KVM) - version: V_(\S+)">
    <description>APC KVM over IP</description>
    <example os.product="16-port IP KVM" os.version="2.0.0-2">APC - 16-port IP KVM - version: V_2.0.0-2 (Oct/17/06)</example>
    <param pos="0" name="os.vendor" value="APC"/>
    <param pos="0" name="os.family" value="IP KVM"/>
    <param pos="0" name="os.device" value="WAP"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L689-L697 -->
  <fingerprint pattern="^APC Embedded PowerNet SNMP Agent \(.*SW v([^,]+),.*M[oO][dD]:\s*([^,]+),">
    <description>APC Embedded PowerNet</description>
    <example os.version="2.2.4.a" os.product="AP9605">APC Embedded PowerNet SNMP Agent (FW v3.0.2 SW v2.2.4.a, HW ged~, MOD: AP9605, Mfg: 06/24/1998, SN: X)</example>
    <example os.version="2.0.3" os.product="AP9206">APC Embedded PowerNet SNMP Agent (SW v2.0.3, HW v2.0B, Mod: AP9206, Mfg 06/22/94, SN: A94063028359)</example>
    <param pos="0" name="os.vendor" value="APC"/>
    <param pos="0" name="os.device" value="UPS"/>
    <param pos="1" name="os.version"/>
    <param pos="2" name="os.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L776-L788 -->
  <fingerprint pattern="^Aruba.*revision\s+(?:([^\.]+)\.)?([\d\.]+).*ROM.*$">
    <description>HP Aruba Network Switch</description>
    <example hw.model="WC" os.version="16.11.0004">Aruba JL256A 2930F-48G-PoE+-4SFP+ Switch, revision WC.16.11.0004, ROM WC.16.01.0010</example>
    <example hw.model="KB" os.version="16.10.0002">Aruba JL074A 3810M-48G-PoE+-1-slot Switch, revision KB.16.10.0002, ROM KB.16.01.0009</example>
    <example hw.model="WC" os.version="16.02.0014">Aruba JL258A 2930F-8G-PoE+-2SFP+ Switch, revision WC.16.02.0014, ROM WC.16.01.0003</example>
    <example hw.model="KB" os.version="16.08.0012">Aruba 3810M Switch Stack, revision KB.16.08.0012, ROM KB.16.08.0007</example>
    <param pos="0" name="os.vendor" value="Aruba"/>
    <param pos="0" name="os.family" value="Aruba"/>
    <param pos="0" name="os.product" value="AOS-S"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="1" name="hw.model"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L790-L799 -->
  <fingerprint pattern="ArubaOS \(MODEL: ([^\)]+)\), Version (8\.[^\s]+)">
    <description>Aruba OS 8</description>
    <example hw.model="ArubaMM-VA" os.version="8.12.0.2">ArubaOS (MODEL: ArubaMM-VA), Version 8.12.0.2 SSR (90468)</example>
    <param pos="0" name="os.vendor" value="Aruba"/>
    <param pos="0" name="os.family" value="Aruba"/>
    <param pos="0" name="os.product" value="AOS-8"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="1" name="hw.model"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L1230-L1238 -->
  <fingerprint pattern="^SP NC-[^,]+, Firmware Ver\.(\S+)">
    <description>Brother multifunction device</description>
    <example os.version="B">SP NC-6300h, Firmware Ver.B  ,MID 5CS-157</example>
    <example os.version="C">SP NC-6300h, Firmware Ver.C  ,MID 5CS-157</example>
    <param pos="0" name="os.certainty" value="0.7"/>
    <param pos="0" name="os.vendor" value="Brother"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L1240-L1263 -->
  <fingerprint pattern="^Brother (NC-\d+\S+),\s*Firmware Ver\.\s?([^\s,]+)">
    <description>Brother multifunction device - variant 1</description>
    <example os.product="NC-130h" os.version="0.09">Brother NC-130h, Firmware Ver.0.09  ,MID 8CA-A17-001</example>
    <example os.product="NC-6800h" os.version="1.04">Brother NC-6800h, Firmware Ver.1.04  (09.05.08),MID 8C5-D61,FID 2</example>
    <example os.product="NC-6400h" os.version="1.11">Brother NC-6400h, Firmware Ver.1.11 (06.12.20),MID 84UZ92</example>
    <example os.product="NC-170h" os.version="0.09">Brother NC-170h, Firmware Ver.0.09 ,MID 8CA-H11-001</example>
    <example os.product="NC-8200h" os.version="1.03">Brother NC-8200h, Firmware Ver.1.03 (10.05.20),MID 84UC07</example>
    <example os.product="NC-110h" os.version="A">Brother NC-110h, Firmware Ver.A ,MID 8CA-814-201</example>
    <example os.product="NC-140w" os.version="0.09">Brother NC-140w, Firmware Ver.0.09 ,MID 8CA-A17-001</example>
    <example os.product="NC-2010p" os.version="3.62">Brother NC-2010p, Firmware Ver. 3.62 (99.02.19</example>
    <example os.product="NC-220w" os.version="0.09">Brother NC-220w, Firmware Ver.0.09 ,MID 8CA-K13-001</example>
    <example os.product="NC-220w" os.version="0.09">Brother NC-220w, Firmware Ver.0.09 ,MID 8CA-K13-101</example>
    <example os.product="NC-270w" os.version="0.01">Brother NC-270w, Firmware Ver.0.01 (11.05.24),MID 8CA-P01-001</example>
    <example os.product="NC-3100s" os.version="4.69">Brother NC-3100s,Firmware Ver.4.69,MID 54S601</example>
    <example os.product="NC-6200h" os.version="A">Brother NC-6200h, Firmware Ver.A ,MID 8C5-A15,FID 2</example>
    <example os.product="NC-6300h" os.version="K">Brother NC-6300h, Firmware Ver.K ,MID 5CS-101</example>
    <example os.product="NC-7200w" os.version="1.03">Brother NC-7200w, Firmware Ver.1.03 (06.04.11),MID 8C5-B17,FID 2</example>
    <example os.product="NC-7900w" os.version="1.04">Brother NC-7900w, Firmware Ver.1.04 (12.02.15),MID 84U-D05</example>
    <param pos="0" name="os.certainty" value="0.7"/>
    <param pos="0" name="os.vendor" value="Brother"/>
    <param pos="1" name="os.product"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L1772-L1782 -->
  <fingerprint pattern="^Cisco IOS XR Software.*Version ([\w.]*)">
    <description>Cisco IOS XR Software</description>
    <example os.version="4.3.2">Cisco IOS XR Software (Cisco IOS XRv Series),  Version 4.3.2[Default]</example>
    <example os.version="7.4.1">Cisco IOS XR Software (ASR9K), Version 7.4.1  Copyright (c) 2013-2021 by Cisco Systems, Inc.</example>
    <param pos="0" name="os.certainty" value="0.9"/>
    <param pos="0" name="os.vendor" value="Cisco"/>
    <param pos="0" name="os.product" value="IOS-XR"/>
    <param pos="0" name="os.family" value="IOS"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="1" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L1784-L1795 -->
  <fingerprint pattern="^Cisco IOS Software.*(?:Virtual XE Software|IOS-XE Software|IOSXE).*Version ([\w.()]*)">
    <description>Cisco IOS XE Software</description>
    <example os.version="16.6.8">Cisco IOS Software [Everest], Virtual XE Software (X86_64_LINUX_IOSD-UNIVERSALK9-M), Version 16.6.8, RELEASE SOFTWARE (fc3)</example>
    <example os.version="15.1(3)S2">Cisco IOS Software, IOS-XE Software (PPC_LINUX_IOSD-ADVENTERPRISEK9-M), Version 15.1(3)S2, RELEASE SOFTWARE (fc1)</example>
    <example os.version="17.12.5">Cisco IOS Software [Dublin], Catalyst L3 Switch Software (CAT9K_LITE_IOSXE), Version 17.12.5, RELEASE SOFTWARE (fc5)</example>
    <param pos="0" name="os.certainty" value="0.9"/>
    <param pos="0" name="os.vendor" value="Cisco"/>
    <param pos="0" name="os.product" value="IOS-XE"/>
    <param pos="0" name="os.family" value="IOS"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="1" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2293-L2298 -->
  <fingerprint pattern="^D-link Corp\. Access Point$">
    <description>D-link WAP</description>
    <example>D-link Corp. Access Point</example>
    <param pos="0" name="os.vendor" value="D-Link"/>
    <param pos="0" name="os.device" value="WAP"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2300-L2306 -->
  <fingerprint pattern="^D-Link (\S+) Print Server$">
    <description>D-link Print Server</description>
    <example os.product="DP-301P+">D-Link DP-301P+ Print Server</example>
    <param pos="0" name="os.vendor" value="D-Link"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2401-L2412 -->
  <fingerprint pattern="^EPSON ([A-Z]\S+); Net ([^,]+),ESS (?:[^,]+),IOT (\S+)$">
    <description>Epson Printer - verbose variant</description>
    <example os.product="AL-C1750N" os.version="02.17.00" os.version.version="98.48">EPSON AL-C1750N; Net 98.48,ESS 201103111031,IOT 02.17.00</example>
    <example os.product="AL-C2900" os.version="04.00.00" os.version.version="96.51">EPSON AL-C2900; Net 96.51,ESS 201103101328,IOT 04.00.00</example>
    <example os.product="AL-CX29" os.version="04.00.00" os.version.version="96.55">EPSON AL-CX29; Net 96.55,ESS 201106281159,IOT 04.00.00</example>
    <example os.product="LP-S620" os.version="02.17.02" os.version.version="98.48">EPSON LP-S620; Net 98.48,ESS 201103111031,IOT 02.17.02</example>
    <param pos="0" name="os.vendor" value="Epson"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="3" name="os.version"/>
    <param pos="2" name="os.version.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2414-L2429 -->
  <fingerprint pattern="^EPSON ([A-Z]\S+) (\d+\.\S+)$">
    <description>Epson Printer - model and version</description>
    <example os.product="AL-C2000" os.version="01.00">EPSON AL-C2000 01.00</example>
    <example os.product="AL-C8500" os.version="01.00">EPSON AL-C8500 01.00</example>
    <example os.product="EPL-N2050+" os.version="01.00">EPSON EPL-N2050+ 01.00</example>
    <example os.product="EPL-N2700" os.version="01.00">EPSON EPL-N2700 01.00</example>
    <example os.product="EPL-N2750" os.version="01.00">EPSON EPL-N2750 01.00</example>
    <example os.product="EPL-N4000+" os.version="01.00">EPSON EPL-N4000+ 01.00</example>
    <example os.product="LP-8700PS3" os.version="01.00">EPSON LP-8700PS3 01.00</example>
    <example os.product="LP-9600" os.version="01.00">EPSON LP-9600 01.00</example>
    <example os.product="LP-9600S" os.version="01.00">EPSON LP-9600S 01.00</example>
    <param pos="0" name="os.vendor" value="Epson"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2598-L2608 -->
  <fingerprint pattern="^FUJI XEROX ((?:Document Centre|DocuCentre-\S+) [^\s;]+)">
    <description>Xerox Document Centre Multi-function System - Fuji variant</description>
    <example os.product="Document Centre C360">FUJI XEROX Document Centre C360;ESS 1.131.11,IOT 6.6.5,IIT 12.7.0,IIT D12.0.0,ADF 10.3.0,FAX 11.20.50</example>
    <example os.product="Document Centre C400">FUJI XEROX Document Centre C400 v 2. 0. 6</example>
    <example os.product="Document Centre 405">FUJI XEROX Document Centre 405</example>
    <example os.product="DocuCentre-III C2200">FUJI XEROX DocuCentre-III C2200 ;ESS1.120.4,IOT 20.6.0,IIT 22.9.0,ADF 20.0.0,FAX 11.20.55,SJFI3.0.10,SSMI1.9.0</example>
    <param pos="0" name="os.vendor" value="Fuji Xerox"/>
    <param pos="0" name="os.family" value="Document Centre"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2610-L2616 -->
  <fingerprint pattern="^FUJI XEROX (\S+ [^\s;]+)">
    <description>FUJI Xerox default</description>
    <example os.product="ApeosPort-II C4300">FUJI XEROX ApeosPort-II C4300 ;ESS 1.121.8,IOT 3.8.2,IIT 7.6.0,ADF 11.6.3,FAX 11.20.53</example>
    <param pos="0" name="os.vendor" value="Fuji Xerox"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2676-L2684 -->
  <fingerprint pattern="^HP IP Console Switch G2 \S+ - (AF\d+) \d+\.\d+\.\d+\.\d+$">
    <description>HP Console Switch</description>
    <example hw.product="AF622">HP IP Console Switch G2 4x1Ex32 - AF622 1.20.19.23386</example>
    <example hw.product="AF621">HP IP Console Switch G2 2x1Ex16 - AF621 1.20.0.22575</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.device" value="KVM"/>
    <param pos="0" name="os.product" value="G2 Console Switch"/>
    <param pos="1" name="hw.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L2779-L2790 -->
  <fingerprint pattern="^HP Comware Platform Software Comware Software Version ([^\s,]+)[,\s]\s*(?:Release|Alpha|Beta)\s*(\S+) HP (\S+) Router">
    <description>HP Comware</description>
    <example os.version="5.20" hw.product="A6602" os.version.version="2603P08">HP Comware Platform Software Comware Software Version 5.20,Release 2603P08 HP A6602 Router Copyright(c) 2010-2011 Hewlett-Packard Development Company, L.P.</example>
    <example os.version="5.20" hw.product="A6608" os.version.version="2603P08">HP Comware Platform Software Comware Software Version 5.20,Release 2603P08 HP A6608 Router Copyright(c) 2010-2011 Hewlett-Packard Development Company, L.P.</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.family" value="Comware"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.product" value="Comware"/>
    <param pos="3" name="hw.product"/>
    <param pos="2" name="os.version.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4199-L4206 -->
  <fingerprint pattern="^Lexmark C760 version ([\d.]+)">
    <description>Lexmark C760 Color Laser Printer</description>
    <param pos="0" name="os.certainty" value="1.0"/>
    <param pos="0" name="os.vendor" value="Lexmark"/>
    <param pos="0" name="os.product" value="C760"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4208-L4225 -->
  <fingerprint pattern="^Lexmark (\S+) version (\S+)">
    <description>Lexmark Laser Printer</description>
    <example os.product="C524" os.version="NS.NP.N212">Lexmark C524 version NS.NP.N212 kernel 2.6.6 All-N-1</example>
    <example os.product="T522" os.version="54.30.06">Lexmark T522 version 54.30.06 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T522" os.version="54.10.33">Lexmark T522 version 54.10.33 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T622" os.version="54.10.37">Lexmark T622 version 54.10.37 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T630" os.version="55.10.19">Lexmark T630 version 55.10.19 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T632" os.version="55.10.87">Lexmark T632 version 55.10.87 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T634" os.version="55.10.19">Lexmark T634 version 55.10.19 kernel 2.4.0-test6 All-N-1</example>
    <example os.product="T642" os.version="NS.NP.N118">Lexmark T642 version NS.NP.N118 kernel 2.6.6 All-N-1</example>
    <example os.product="T644" os.version="NS.NP.N118">Lexmark T644 version NS.NP.N118 kernel 2.6.6 All-N-1</example>
    <example os.product="T644" os.version="NS.NP.N219">Lexmark T644 version NS.NP.N219 kernel 2.6.6 All-N-1</example>
    <param pos="0" name="os.certainty" value="1.0"/>
    <param pos="0" name="os.vendor" value="Lexmark"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4367-L4373 -->
  <fingerprint pattern="^KYOCERA MITA Printing System$">
    <description>KYOCERA MITA printer</description>
    <example>KYOCERA MITA Printing System</example>
    <param pos="0" name="os.certainty" value="0.5"/>
    <param pos="0" name="os.vendor" value="Kyocera Mita"/>
    <param pos="0" name="os.device" value="Printer"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4375-L4383 -->
  <fingerprint pattern="^KYOCERA Printer I/F (IB-.*) Ver">
    <description>KYOCERA MITA printer - version variant</description>
    <example os.product="IB-23">KYOCERA Printer I/F IB-23 Ver 1.1.0</example>
    <example os.product="IB-20/21">KYOCERA Printer I/F IB-20/21 Ver 1.1.1</example>
    <param pos="0" name="os.certainty" value="0.5"/>
    <param pos="0" name="os.vendor" value="Kyocera Mita"/>
    <param pos="1" name="os.product"/>
    <param pos="0" name="os.device" value="Printer"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4677-L4687 -->
  <fingerprint pattern="^Linux (.*?) ([0-9]+\.[0-9]+\.[0-9]+\S*).* (?:[0-9]{4}|[A-Z][A-Z][A-Z]{1,2}|\+[0-9]+|Local time.*(?:manual|zic|m\S*)) (\S+)">
    <description>Linux x86_64 Generic - hostname variant</description>
    <example os.arch="x86_64" os.version="2.6.9" linux.kernel.version="2.6.9" host.name="hostname">Linux hostname 2.6.9 #2 SMP Tue Jun 26 16:10:49 EDT 2012 x86_64</example>
    <param pos="0" name="os.certainty" value="0.5"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="Linux"/>
    <param pos="2" name="os.version"/>
    <param pos="1" name="host.name"/>
    <param pos="2" name="linux.kernel.version"/>
    <param pos="3" name="os.arch"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L4689-L4698 -->
  <fingerprint pattern="^Linux ([0-9]+\.[0-9]+\.[0-9]+\S*).* (?:[0-9]{4}|[A-Z][A-Z][A-Z]{1,2}|\+[0-9]+|Local time.*(?:manual|zic|m\S*)) (\S+)">
    <description>Linux Generic</description>
    <example os.version="2.6.9" linux.kernel.version="2.6.9" os.arch="x86_64">Linux 2.6.9 #2 SMP Tue Jun 26 16:10:49 EDT 2012 x86_64</example>
    <param pos="0" name="os.certainty" value="0.5"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="Linux"/>
    <param pos="1" name="os.version"/>
    <param pos="1" name="linux.kernel.version"/>
    <param pos="2" name="os.arch"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L5091-L5099 -->
  <fingerprint pattern="^Hardware: \S+64.*Software: Windows Version 6.3 \(Build 9600">
    <description>Windows 8.1 on x86_64</description>
    <example>Hardware: AMD64 Family 21 Model 0 Stepping 2 AT/AT COMPATIBLE - Software: Windows Version 6.3 (Build 9600 Multiprocessor Free)</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows 8.1"/>
    <param pos="0" name="os.arch" value="x86_64"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_8.1:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L5111-L5120 -->
  <fingerprint pattern="Windows\s\S+\s(6\.2\.\d+)\s+Server\s[\d\.]+\s(\w+)">
    <description>Windows Server 2012</description>
    <example os.version="6.2.9200" os.arch="Intel64">Windows w12-srv-snmp 6.2.9200   Server 4.0 Intel64 Family 6 Model 26 Stepping 4</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.product" value="Windows Server 2012"/>
    <param pos="2" name="os.arch"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_server_2012:{os.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L5784-L5810 -->
  <fingerprint pattern="^NRG ((?:MP|SP )?\S+|DSm\d+) (?:V|v)?\.?(\S+)">
    <description>Ricoh NRG network multifunction device</description>
    <example hw.product="SP C312DN" os.version="1.03" os.product="SP C312DN">NRG SP C312DN V1.03 / NRG Network Printer C model</example>
    <example os.product="MP" os.version="3350" hw.product="MP">NRG MP 3350 1.10 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="MP" os.version="C3500" hw.product="MP">NRG MP C3500 1.67 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="DSm415" os.version="0.29.01" hw.product="DSm415">NRG DSm415 0.29.01 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="MP" os.version="171" hw.product="MP">NRG MP 171 1.00.1 / NRG Network Printer C model / NRG Network Scanner C model / NRG Network Facsimile C model</example>
    <example os.product="SP C231SF" os.version="1.14a" hw.product="SP C231SF">NRG SP C231SF v1.14a / NRG Network Printer C model / NRG Network Scanner C model / NRG Network Facsimile C model</example>
    <example os.product="DSm622" os.version="1.05" hw.product="DSm622">NRG DSm622 1.05 / NRG Network Printer C model / NRG Network Scanner C model / NRG Network Facsimile C model</example>
    <example os.product="MP" os.version="C2550" hw.product="MP">NRG MP C2550 1.14 / NRG Network Printer C model / NRG Network Scanner C model / NRG Network Facsimile C model</example>
    <example os.product="MP" os.version="C3500" hw.product="MP">NRG MP C3500 1.70 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="MP" os.version="C4000" hw.product="MP">NRG MP C4000 1.24 / NRG Network Printer C model / NRG Network Scanner C model / NRG Network Facsimile C model</example>
    <example os.product="MP" os.version="C4500" hw.product="MP">NRG MP C4500 1.65 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="4525/4508/4502" os.version="5.25" hw.product="4525/4508/4502">NRG 4525/4508/4502 5.25 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="6002/6005/6008" os.version="1.12.3" hw.product="6002/6005/6008">NRG 6002/6005/6008 1.12.3 / NRG Network Printer C model / NRG Network Scanner C model</example>
    <example os.product="C7417" os.version="1.00" hw.product="C7417">NRG C7417 1.00 / NRG Network Printer C model</example>
    <example os.product="C7425dn" os.version="1.10" hw.product="C7425dn">NRG C7425dn 1.10 / NRG Network Printer C model</example>
    <example os.product="C7435n" os.version="1.05" hw.product="C7435n">NRG C7435n 1.05 / NRG Network Printer C model</example>
    <example hw.product="DSc38" os.version="2.13" os.product="DSc38">NRG DSc38 V.2.13 / NRG Network Printer C model</example>
    <param pos="0" name="os.vendor" value="Ricoh"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
    <param pos="0" name="hw.vendor" value="Ricoh"/>
    <param pos="0" name="hw.device" value="Printer"/>
    <param pos="1" name="hw.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L6008-L6025 -->
  <fingerprint pattern="^pfSense\s(\S+)\s(\d+\.\d+(?:\.\d+)?)-RELEASE.*(FreeBSD)\s([\d\.]+-(?:STABLE|RELEASE)(?:-p\d+)?).*\s(\w+)$">
    <description>pfSense</description>
    <example service.vendor="FreeBSD" service.product="bsnmpd" service.component.vendor="pfSense" service.component.product="pfSense" service.component.version="2.3.4" os.vendor="FreeBSD" os.family="FreeBSD" os.product="FreeBSD" os.version="10.3-RELEASE-p19" os.arch="amd64" host.name="pfSense.localdomain">pfSense pfSense.localdomain 2.3.4-RELEASE pfSense FreeBSD 10.3-RELEASE-p19 amd64</example>
    <example service.vendor="FreeBSD" service.product="bsnmpd" service.component.vendor="pfSense" service.component.product="pfSense" service.component.version="2.1" os.vendor="FreeBSD" os.family="FreeBSD" os.product="FreeBSD" os.version="8.3-RELEASE-p11" os.arch="i386" host.name="example.com">pfSense example.com 2.1-RELEASE nanobsd FreeBSD 8.3-RELEASE-p11 i386</example>
    <param pos="0" name="service.product" value="bsnmpd"/>
    <param pos="0" name="service.component.vendor" value="pfSense"/>
    <param pos="0" name="service.component.product" value="pfSense"/>
    <param pos="0" name="os.certainty" value="0.9"/>
    <param pos="1" name="host.name"/>
    <param pos="2" name="service.component.version"/>
    <param pos="0" name="service.component.cpe23" value="cpe:/a:pfsense:pfsense:{service.component.version}"/>
    <param pos="3" name="os.vendor"/>
    <param pos="3" name="service.vendor"/>
    <param pos="3" name="os.family"/>
    <param pos="3" name="os.product"/>
    <param pos="4" name="os.version"/>
    <param pos="5" name="os.arch"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L6158-L6182 -->
  <fingerprint pattern="^RICOH Aficio ((?:[MS]P )?\S+) ([0-9\.a-zA-Z]+) ">
    <description>Ricoh Aficio multifunction device</description>
    <example os.product="1022" os.version="5.20">RICOH Aficio 1022 5.20 / RICOH Network Printer C model / RICOH Network Facsimile C model</example>
    <example os.product="1232C" os.version="2.07.2">RICOH Aficio 1232C 2.07.2 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="1515" os.version="0.29.03">RICOH Aficio 1515 0.29.03 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="1515" os.version="0.29.04">RICOH Aficio 1515 0.29.04 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="2015" os.version="0.40.07">RICOH Aficio 2015 0.40.07 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="2027" os.version="1.04">RICOH Aficio 2027 1.04 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="2035" os.version="1.05.1">RICOH Aficio 2035 1.05.1 / RICOH Network Printer C model / RICOH Network Scanner C model</example>
    <example os.product="2035e" os.version="2.40">RICOH Aficio 2035e 2.40 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP 1600" os.version="1.00.1">RICOH Aficio MP 1600 1.00.1 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP 161" os.version="1.03">RICOH Aficio MP 161 1.03 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP 5500" os.version="2.06">RICOH Aficio MP 5500 2.06 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP 5500" os.version="2.04">RICOH Aficio MP 5500 2.04 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP C2500" os.version="1.62.1">RICOH Aficio MP C2500 1.62.1 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP C2500" os.version="1.66">RICOH Aficio MP C2500 1.66 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="MP C3000" os.version="1.70">RICOH Aficio MP C3000 1.70 / RICOH Network Printer C model / RICOH Network Scanner C model / RICOH Network Facsimile C model</example>
    <example os.product="2045" os.version="1.06s">RICOH Aficio 2045 1.06s / RICOH Network Printer C model / RICOH Network Scanner C model</example>
    <example os.product="SP C411DN" os.version="1.01">RICOH Aficio SP C411DN 1.01 / RICOH Network Printer C model</example>
    <param pos="0" name="os.vendor" value="Ricoh"/>
    <param pos="0" name="os.family" value="Aficio"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L6428-L6438 -->
  <fingerprint pattern="^(CSS\S+) SwOS v(\S+)$">
    <description>MikroTik Swtich</description>
    <example hw.product="CSS326-24G-2S+" os.version="2.13">CSS326-24G-2S+ SwOS v2.13</example>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="0" name="os.product" value="SwOS"/>
    <param pos="0" name="hw.vendor" value="MikroTik"/>
    <param pos="0" name="hw.device" value="Switch"/>
    <param pos="1" name="hw.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L6486-L6494 -->
  <fingerprint pattern="^Samsung(?: Samsung)? ([^;\s]+)(?: \d\S+)?(?: Series)?(?: Series)?;?\s*(?:OS )?V?([^\;\s]+)\s?.*?;.*Engine">
    <description>Samsung Printer</description>
    <example os.product="CLP-300" os.version="CLP300N_V1.01.02.01">Samsung CLP-300; CLP300N_V1.01.02.01 11-15-2006;Engine 1.01.57;NIC V4.01.06(CLP-300) 11-03-2006;S/N XXXXXXXXXXXXXXXX</example>
    <example os.product="SCX-470x" os.version="3.00.01.04">Samsung Samsung SCX-470x Series; V3.00.01.04 SEP-16-2011;Engine V1.02.05 09-02-2011;NIC V6.01.00;S/N XXXXXXXXXXXXXXXX</example>
    <param pos="0" name="os.vendor" value="Samsung"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
    <param pos="2" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L6496-L6504 -->
  <fingerprint pattern="^Samsung (CLX-\S+)$">
    <description>Samsung Printer - model only variant</description>
    <example os.product="CLX-7285">Samsung CLX-7285</example>
    <example os.product="CLX-7355">Samsung CLX-7355</example>
    <example os.product="CLX-7455">Samsung CLX-7455</example>
    <param pos="0" name="os.vendor" value="Samsung"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="1" name="os.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L7417-L7427 -->
  <fingerprint pattern="^(UAP-[^\s]+) ([0-9][.a-zA-Z0-9\-]+)$">
    <description>Ubiquiti Wireless UAP</description>
    <example hw.product="UAP-AC-Mesh-Pro" hw.version="4.3.20.11298">UAP-AC-Mesh-Pro 4.3.20.11298</example>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
    <param pos="0" name="hw.device" value="WAP"/>
    <param pos="1" name="hw.product"/>
    <param pos="2" name="hw.version"/>
    <param pos="0" name="os.vendor" value="Ubiquiti"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.device" value="WAP"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/snmp_sysdescr.xml#L7429-L7440 -->
  <fingerprint pattern="^(EdgeSwitch [^,]+), ([0-9][.a-zA-Z0-9\-]+), Linux ([0-9][.a-zA-Z0-9\-]+)">
    <description>Ubiquiti EdgeSwitch w/Version and Linux version</description>
    <example hw.product="EdgeSwitch 48-Port Lite" hw.version="1.8.1.5145168" os.version="3.6.5-1b505fb7">EdgeSwitch 48-Port Lite, 1.8.1.5145168, Linux 3.6.5-1b505fb7, 1.1.0.5102011</example>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
    <param pos="0" name="hw.device" value="Switch"/>
    <param pos="1" name="hw.product"/>
    <param pos="2" name="hw.version"/>
    <param pos="0" name="os.vendor" value="Ubiquiti"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="3" name="os.version"/>
  </fingerprint>
</fingerprints>
```

### 6.4 `xml/http_servers.xml` (trechos)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml (trechos; cada bloco com suas linhas) — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<?xml version='1.0' encoding='UTF-8'?>
<fingerprints matches="http_header.server" protocol="http" database_type="service" preference="0.90">
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L154-L162 -->
  <fingerprint pattern="(?i)^Apache/\d$">
    <description>Apache returning only its major version number</description>
    <example>Apache/1</example>
    <example>Apache/2</example>
    <param pos="0" name="service.vendor" value="Apache"/>
    <param pos="0" name="service.product" value="HTTPD"/>
    <param pos="0" name="service.family" value="Apache"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:apache:http_server:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L164-L172 -->
  <fingerprint pattern="^Apache ([\d.]+)$">
    <description>Apache returning just version number</description>
    <example service.version="1.3.29">Apache 1.3.29</example>
    <param pos="0" name="service.vendor" value="Apache"/>
    <param pos="0" name="service.product" value="HTTPD"/>
    <param pos="0" name="service.family" value="Apache"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:apache:http_server:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L261-L274 -->
  <fingerprint pattern="^Microsoft-IIS/([1234]\.0)$">
    <description>Microsoft IIS 1.0 - 4.0 runs on Windows NT 4.0</description>
    <example service.version="4.0">Microsoft-IIS/4.0</example>
    <param pos="0" name="service.vendor" value="Microsoft"/>
    <param pos="0" name="service.product" value="IIS"/>
    <param pos="0" name="service.family" value="IIS"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:microsoft:iis:{service.version}"/>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows NT"/>
    <param pos="0" name="os.version" value="4.0"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_nt:4.0"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L276-L288 -->
  <fingerprint pattern="^Microsoft-IIS/5.0$">
    <description>Microsoft IIS 5.0 runs on Windows 2000</description>
    <example>Microsoft-IIS/5.0</example>
    <param pos="0" name="service.vendor" value="Microsoft"/>
    <param pos="0" name="service.product" value="IIS"/>
    <param pos="0" name="service.family" value="IIS"/>
    <param pos="0" name="service.version" value="5.0"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:microsoft:iis:5.0"/>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows 2000"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_2000:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L424-L439 -->
  <fingerprint pattern="^Microsoft-WinCE/(\d\.\d+)$">
    <description>Windows CE embedded devices, including HP iPAQ, Palm Treo, Motorola phones, and many more</description>
    <example os.version="4.10" service.version="4.10">Microsoft-WinCE/4.10</example>
    <example service.version="4.20" os.version="4.20">Microsoft-WinCE/4.20</example>
    <example service.version="5.0" os.version="5.0">Microsoft-WinCE/5.0</example>
    <param pos="0" name="service.vendor" value="Microsoft"/>
    <param pos="0" name="service.product" value="Windows CE Web Server"/>
    <param pos="0" name="service.family" value="Windows CE Web Server"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="os.certainty" value="0.9"/>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows CE"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_ce:{os.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L620-L625 -->
  <fingerprint pattern="^PHP/(\S+)\s+ZendServer/\S+$">
    <description>PHP with ZendServer</description>
    <example service.component.version="5.3.14">PHP/5.3.14 ZendServer/5.0</example>
    <param pos="0" name="service.component.product" value="PHP"/>
    <param pos="1" name="service.component.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L930-L936 -->
  <fingerprint pattern="^mini_httpd$">
    <description>ACME mini_httpd</description>
    <example>mini_httpd</example>
    <param pos="0" name="service.vendor" value="ACME"/>
    <param pos="0" name="service.product" value="mini_httpd"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:acme:mini_httpd:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1078-L1089 -->
  <fingerprint pattern="^Mikrotik HttpProxy$">
    <description>MikroTik RouterOS - Proxy service</description>
    <example>Mikrotik HttpProxy</example>
    <param pos="0" name="service.vendor" value="MikroTik"/>
    <param pos="0" name="service.product" value="HttpProxy"/>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.product" value="RouterOS"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:mikrotik:routeros:-"/>
    <param pos="0" name="hw.vendor" value="MikroTik"/>
    <param pos="0" name="hw.device" value="Router"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1218-L1224 -->
  <fingerprint pattern="^MiniServ/([0-9.]*)$">
    <description>mini_httpd</description>
    <example service.version="0.01">MiniServ/0.01</example>
    <param pos="0" name="service.product" value="HTTP"/>
    <param pos="0" name="service.family" value="WebServer"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1449-L1462 -->
  <fingerprint pattern="^Jetty\/([1-6]\.[\w.]+)(?: \(([^)]*))?">
    <description>Mort Bay Jetty with info</description>
    <example service.version="4.0.1" jetty.info="SunOS 5.8 sparc">Jetty/4.0.1 (SunOS 5.8 sparc)</example>
    <example service.version="4.2.23" jetty.info="SunOS/5.9 sparc java/1.4.2_04">Jetty/4.2.23 (SunOS/5.9 sparc java/1.4.2_04)</example>
    <example service.version="4.2.x" jetty.info="VxWorks/WIND version 2.9 ppc java/1.1-rr-std-b12">Jetty/4.2.x (VxWorks/WIND version 2.9 ppc java/1.1-rr-std-b12)</example>
    <example service.version="5.1.4" jetty.info="Windows Server 2008 R2/6.1 x86 java/1.5.0_22">Jetty/5.1.4 (Windows Server 2008 R2/6.1 x86 java/1.5.0_22</example>
    <example service.version="5.1.10" jetty.info="Linux/2.6.12 i386 java/1.5.0_05">Jetty/5.1.10 (Linux/2.6.12 i386 java/1.5.0_05)</example>
    <param pos="0" name="service.vendor" value="Mort Bay"/>
    <param pos="0" name="service.product" value="Jetty"/>
    <param pos="0" name="service.family" value="Jetty"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:mortbay:jetty:{service.version}"/>
    <param pos="2" name="jetty.info"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1464-L1473 -->
  <fingerprint pattern="^Jetty\(([1-6]\S+)\)$">
    <description>Mort Bay Jetty</description>
    <example service.version="1.4.5">Jetty(1.4.5)</example>
    <example service.version="6.1.12.rc2">Jetty(6.1.12.rc2)</example>
    <param pos="0" name="service.vendor" value="Mort Bay"/>
    <param pos="0" name="service.product" value="Jetty"/>
    <param pos="0" name="service.family" value="Jetty"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:mortbay:jetty:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1539-L1550 -->
  <fingerprint pattern="(?i)^lighttpd(?:/(\d[\d.]+))?">
    <description>Lighttpd</description>
    <example>lighttpd</example>
    <example>Lighttpd</example>
    <example service.version="1.4.16">lighttpd/1.4.16</example>
    <example service.version="1.3.7">lighttpd/1.3.7 (Mar 23 2007/16:00:15)</example>
    <param pos="0" name="service.vendor" value="lighttpd"/>
    <param pos="0" name="service.product" value="lighttpd"/>
    <param pos="0" name="service.family" value="lighttpd"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:lighttpd:lighttpd:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1552-L1559 -->
  <fingerprint pattern="^nginx$">
    <description>nginx without version info</description>
    <example>nginx</example>
    <param pos="0" name="service.product" value="nginx"/>
    <param pos="0" name="service.family" value="nginx"/>
    <param pos="0" name="service.vendor" value="nginx"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:f5:nginx:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L1561-L1572 -->
  <fingerprint pattern="^nginx\/?([\d.]+)?">
    <description>nginx with version info and/or mods</description>
    <example service.version="0.8.53">nginx/0.8.53 + Phusion Passenger 3.0.0 (mod_rails/mod_rack)</example>
    <example service.version="0.8.53">nginx/0.8.53</example>
    <example>nginx + Phusion Passenger 5.1.11</example>
    <example>nginx + Phusion Passenger</example>
    <param pos="0" name="service.product" value="nginx"/>
    <param pos="0" name="service.family" value="nginx"/>
    <param pos="0" name="service.vendor" value="nginx"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:f5:nginx:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2119-L2133 -->
  <fingerprint pattern="^(?:Allegro-Software-)?RomPager(?:-Digi)?/\s*(\S+)">
    <description>Embedded HTTP server used by many vendors and device
      types, including APC, 3Com, Andover Controls, Cisco VoIP, D-Link,
      Extreme Networks, Foundry Networks, Konica Minolta, Kronos
      Timekeeper, McDATA, Netopia, Nortel Networks, Power Measurement Ltd,
      and Xerox.</description>
    <example service.version="4.01">Allegro-Software-RomPager/4.01</example>
    <example service.version="4.07">RomPager/4.07 UPnP/1.0</example>
    <example service.version="4.30b3">Allegro-Software-RomPager/4.30b3</example>
    <example service.version="2.10">Allegro-Software-RomPager/ 2.10</example>
    <example service.version="4.01.1">Allegro-Software-RomPager-Digi/4.01.1</example>
    <param pos="0" name="service.vendor" value="Allegro Software"/>
    <param pos="0" name="service.product" value="RomPager"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2264-L2277 -->
  <fingerprint pattern="^EWS-NIC\d/(\S+)$">
    <description>Xerox Embedded Web Server (EWS)</description>
    <example service.version="6.31">EWS-NIC3/6.31</example>
    <example service.version="13.40">EWS-NIC4/13.40</example>
    <example service.version="13.39">EWS-NIC4/13.39</example>
    <param pos="0" name="service.vendor" value="Xerox"/>
    <param pos="0" name="service.family" value="EWS"/>
    <param pos="0" name="service.product" value="EWS"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="os.vendor" value="Xerox"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="0" name="hw.vendor" value="Xerox"/>
    <param pos="0" name="hw.device" value="Printer"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2372-L2382 -->
  <fingerprint pattern="^Xerox_MicroServer/Xerox11$">
    <description>Xerox Document Centre</description>
    <param pos="0" name="os.vendor" value="Xerox"/>
    <param pos="0" name="os.family" value="Document Centre"/>
    <param pos="0" name="os.product" value="Document Centre"/>
    <param pos="0" name="os.device" value="Printer"/>
    <param pos="0" name="hw.vendor" value="Xerox"/>
    <param pos="0" name="hw.family" value="Document Centre"/>
    <param pos="0" name="hw.product" value="Document Centre"/>
    <param pos="0" name="hw.device" value="Printer"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2392-L2396 -->
  <fingerprint pattern="^D-Link MiniAVServer$">
    <description>D-Link embedded web server for web cams</description>
    <param pos="0" name="os.vendor" value="D-Link"/>
    <param pos="0" name="os.device" value="IP Camera"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2692-L2702 -->
  <fingerprint pattern="^KM-MFP-http/V([\d\.]+)$">
    <description>Kyocera Printers</description>
    <example service.version="0.0.1">KM-MFP-http/V0.0.1</example>
    <param pos="0" name="os.vendor" value="Kyocera"/>
    <param pos="0" name="os.device" value="Multifunction Device"/>
    <param pos="0" name="hw.vendor" value="Kyocera"/>
    <param pos="0" name="hw.device" value="Multifunction Device"/>
    <param pos="0" name="service.vendor" value="Kyocera"/>
    <param pos="0" name="service.product" value="KM-MFP-HTTP"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2738-L2745 -->
  <fingerprint pattern="^GoAhead-(?:Webs|http)$">
    <description>GoAhead-Webs - no version</description>
    <example>GoAhead-Webs</example>
    <param pos="0" name="service.vendor" value="EmbedThis"/>
    <param pos="0" name="service.product" value="GoAhead Webserver"/>
    <param pos="0" name="service.family" value="GoAhead Webserver"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:embedthis:goahead:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2747-L2756 -->
  <fingerprint pattern="(?i)^GoAhead(?:-Webs|-http)?\/([\d.]+)(?: PeerSec-MatrixSSL\/[\d.]+-OPEN)?$">
    <description>GoAhead-Webs - version</description>
    <example service.version="2.5.0">GoAhead-Webs/2.5.0 PeerSec-MatrixSSL/3.4.2-OPEN</example>
    <example service.version="2.5.0">Goahead/2.5.0 PeerSec-MatrixSSL/3.2.1-OPEN</example>
    <example service.version="2.5.0">GoAhead-Webs/2.5.0</example>
    <param pos="0" name="service.vendor" value="Oracle"/>
    <param pos="0" name="service.product" value="GoAhead Webserver"/>
    <param pos="0" name="service.family" value="GoAhead Webserver"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L2923-L2930 -->
  <fingerprint pattern="^JC-HTTPD/((?:\d+\.)*\d+)$">
    <description>An embedded web server, used notably by Oki and Kyocera in printers.</description>
    <example service.version="1.11.14">JC-HTTPD/1.11.14</example>
    <example service.version="1">JC-HTTPD/1</example>
    <param pos="0" name="service.product" value="JC-HTTPD"/>
    <param pos="0" name="service.family" value="JC-HTTPD"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L3026-L3037 -->
  <fingerprint pattern="^Boa/([\d\.]+\S*)">
    <description>Boa web server</description>
    <example service.version="0.94.14rc21">Boa/0.94.14rc21</example>
    <example service.version="0.94.14rc18-ipcam">Boa/0.94.14rc18-ipcam</example>
    <example service.version="0.93.15">Boa/0.93.15 (with Intersil Extensions)</example>
    <example service.version="0.92p">Boa/0.92p OS-9 Version</example>
    <example service.version="0.93.15">Boa/0.93.15</example>
    <param pos="0" name="service.vendor" value="Boa"/>
    <param pos="0" name="service.product" value="Boa"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:boa:boa:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L3067-L3078 -->
  <fingerprint pattern="^(?:Hikvision|DNVRS|DVRDVS)-Webs$">
    <description>Web server found on DVR and webcam servers sourced from Hikvision</description>
    <example>Hikvision-Webs</example>
    <example>DVRDVS-Webs</example>
    <example>DNVRS-Webs</example>
    <param pos="0" name="service.vendor" value="Hikvision"/>
    <param pos="0" name="service.product" value="Hikvision Web Server"/>
    <param pos="0" name="os.vendor" value="Hikvision"/>
    <param pos="0" name="os.device" value="DVR"/>
    <param pos="0" name="hw.vendor" value="Hikvision"/>
    <param pos="0" name="hw.device" value="DVR"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L3454-L3463 -->
  <fingerprint pattern="^airCube$">
    <description>Ubiquiti airMAX airCube accessory</description>
    <example>airCube</example>
    <param pos="0" name="os.vendor" value="Ubiquiti"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
    <param pos="0" name="hw.family" value="airMAX"/>
    <param pos="0" name="hw.product" value="airCube"/>
    <param pos="0" name="hw.device" value="WAP"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4102-L4120 -->
  <fingerprint pattern="^ipos/([\d\.]+) UPnP/[\d\.]+ (TL-\w+)/(\S+)$">
    <description>TP-Link WAP UPnP Server</description>
    <example service.product="TL-WR841N" service.version="6.0/7.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR841N/6.0/7.0</example>
    <example service.product="TL-WR841N" service.version="8.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR841N/8.0</example>
    <example service.product="TL-WR740N" service.version="4.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR740N/4.0</example>
    <example service.product="TL-WR940N" service.version="1.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR940N/1.0</example>
    <example service.product="TL-WR741N" service.version="4.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR741N/4.0</example>
    <example service.product="TL-WR740N" service.version="1.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR740N/1.0</example>
    <example service.product="TL-WR741N" service.version="1.0/2.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR741N/1.0/2.0</example>
    <example service.product="TL-WR740N" service.version="1.0/2.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR740N/1.0/2.0</example>
    <example service.product="TL-WR941N" service.version="2.0" os.version="7.0">ipos/7.0 UPnP/1.0 TL-WR941N/2.0</example>
    <param pos="0" name="service.vendor" value="TP-LINK"/>
    <param pos="2" name="service.product"/>
    <param pos="3" name="service.version"/>
    <param pos="0" name="os.vendor" value="TP-LINK"/>
    <param pos="0" name="os.product" value="ipOS"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.device" value="WAP"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4122-L4130 -->
  <fingerprint pattern="^Router Webserver$">
    <description>TP-Link Router httpd - seen on Wireless N and portable 3G routers</description>
    <example>Router Webserver</example>
    <param pos="0" name="service.vendor" value="TP-LINK"/>
    <param pos="0" name="os.vendor" value="TP-LINK"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="hw.vendor" value="TP-LINK"/>
    <param pos="0" name="hw.device" value="Router"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4276-L4285 -->
  <fingerprint pattern="^RouterOS/(\S+)UPnP/1.0 MikroTik UPnP/1.0$">
    <description>MikroTik RouterOS</description>
    <example os.version="6.43">RouterOS/6.43UPnP/1.0 MikroTik UPnP/1.0</example>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.family" value="RouterOS"/>
    <param pos="0" name="os.product" value="RouterOS"/>
    <param pos="1" name="os.version"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:mikrotik:routeros:{os.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4331-L4342 -->
  <fingerprint pattern="Synology/DSM/(\d+\.\d+\.\d+\.\d+)$">
    <description>Synology DiskStation NAS with IP</description>
    <example host.ip="192.168.1.100">Synology/DSM/192.168.1.100</example>
    <param pos="0" name="hw.vendor" value="Synology"/>
    <param pos="0" name="hw.family" value="DiskStation"/>
    <param pos="0" name="hw.device" value="NAS"/>
    <param pos="0" name="os.device" value="NAS"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="DSM"/>
    <param pos="0" name="os.vendor" value="Synology"/>
    <param pos="1" name="host.ip"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4344-L4351 -->
  <fingerprint pattern="Synology/DSM/(\S+)$">
    <description>Synology DiskStation NAS with hostname</description>
    <example host.name="stuff">Synology/DSM/stuff</example>
    <param pos="0" name="hw.vendor" value="Synology"/>
    <param pos="0" name="hw.family" value="DiskStation"/>
    <param pos="0" name="hw.device" value="NAS"/>
    <param pos="1" name="host.name"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4783-L4789 -->
  <fingerprint pattern="UNMS (\d+\.\d+\.\d+)">
    <description>Ubiquiti UNMS</description>
    <example service.version="1.2.7">302 Found UNMS 1.2.7</example>
    <param pos="0" name="service.vendor" value="Ubiquiti"/>
    <param pos="0" name="service.product" value="UNMS"/>
    <param pos="1" name="service.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/http_servers.xml#L4791-L4800 -->
  <fingerprint pattern="^xxxxxxxx-xxxxx$">
    <description>Fortinet - device unknown</description>
    <example>xxxxxxxx-xxxxx</example>
    <param pos="0" name="os.vendor" value="Fortinet"/>
    <param pos="0" name="os.family" value="FortiOS"/>
    <param pos="0" name="os.product" value="FortiOS"/>
    <param pos="0" name="os.device" value="Firewall"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:fortinet:fortios:-"/>
    <param pos="0" name="hw.vendor" value="Fortinet"/>
  </fingerprint>
</fingerprints>
```

### 6.5 `xml/html_title.xml` (trechos)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml (trechos; cada bloco com suas linhas) — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<?xml version='1.0' encoding='UTF-8'?>
<fingerprints matches="html_title" protocol="http" database_type="service" preference="0.90">
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L219-L226 -->
  <fingerprint pattern="^NETSurveillance WEB$">
    <description>NetSurveillance web interface on DVR and IP Camera devices sourced from Xiongmai Technology</description>
    <example>NETSurveillance WEB</example>
    <param pos="0" name="service.vendor" value="Xiongmai Technology"/>
    <param pos="0" name="service.product" value="uc-httpd"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:xiongmaitech:uc-httpd:-"/>
    <param pos="0" name="os.vendor" value="Xiongmai Technology"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L269-L276 -->
  <fingerprint pattern="^Windows CE$">
    <description>Windows CE</description>
    <example>Windows CE</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows CE"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows_ce:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L374-L386 -->
  <fingerprint pattern="^(?:Parallels )?Plesk (?:(?:Onyx|Panel) )?([\d\.]+) for Microsoft Windows$">
    <description>Plesk web hosting platform with a version on Windows</description>
    <example service.version="12.5.30">Plesk 12.5.30 for Microsoft Windows</example>
    <example service.version="11.5.30">Parallels Plesk Panel 11.5.30 for Microsoft Windows</example>
    <param pos="0" name="service.vendor" value="Parallels"/>
    <param pos="0" name="service.product" value="Plesk"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:parallels:parallels_plesk_panel:{service.version}"/>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L406-L411 -->
  <fingerprint pattern="^Web Viewer for Samsung DVR$">
    <description>Samsung DVRs</description>
    <example>Web Viewer for Samsung DVR</example>
    <param pos="0" name="hw.vendor" value="Samsung"/>
    <param pos="0" name="hw.device" value="DVR"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L452-L464 -->
  <fingerprint pattern="^(.{0,512}).nbsp;-.nbsp;Synology.nbsp;DiskStation$">
    <description>Synology DiskStation</description>
    <example host.name="DiskStation">DiskStation&amp;nbsp;-&amp;nbsp;Synology&amp;nbsp;DiskStation</example>
    <example host.name="DS218">DS218&amp;nbsp;-&amp;nbsp;Synology&amp;nbsp;DiskStation</example>
    <param pos="0" name="hw.vendor" value="Synology"/>
    <param pos="0" name="hw.family" value="DiskStation"/>
    <param pos="0" name="hw.device" value="NAS"/>
    <param pos="0" name="os.device" value="NAS"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="DSM"/>
    <param pos="0" name="os.vendor" value="Synology"/>
    <param pos="1" name="host.name"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L466-L481 -->
  <fingerprint pattern="Synology Web Station!$">
    <description>Synology with WebStation web hosting</description>
    <example>Hello! Welcome to Synology Web Station!</example>
    <example>Hallo! Herzlich Willkommen bei Synology Web Station!</example>
    <param pos="0" name="service.vendor" value="Synology"/>
    <param pos="0" name="service.family" value="Diskstation"/>
    <param pos="0" name="service.product" value="Web Station"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:synology:web_station:-"/>
    <param pos="0" name="hw.vendor" value="Synology"/>
    <param pos="0" name="hw.family" value="DiskStation"/>
    <param pos="0" name="hw.device" value="NAS"/>
    <param pos="0" name="os.device" value="NAS"/>
    <param pos="0" name="os.family" value="Linux"/>
    <param pos="0" name="os.product" value="DSM"/>
    <param pos="0" name="os.vendor" value="Synology"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L491-L502 -->
  <fingerprint pattern="^Web Filter Block Override$">
    <description>Fortinet FortiGate/Fortiguard Web Filter</description>
    <example>Web Filter Block Override</example>
    <param pos="0" name="os.vendor" value="Fortinet"/>
    <param pos="0" name="os.family" value="FortiOS"/>
    <param pos="0" name="os.product" value="FortiOS"/>
    <param pos="0" name="os.device" value="Firewall"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:fortinet:fortios:-"/>
    <param pos="0" name="hw.vendor" value="Fortinet"/>
    <param pos="0" name="hw.family" value="FortiGate"/>
    <param pos="0" name="hw.device" value="Firewall"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L504-L515 -->
  <fingerprint pattern="^FortiGate$">
    <description>Fortinet FortiGate Network Firewall</description>
    <example>FortiGate</example>
    <param pos="0" name="os.vendor" value="Fortinet"/>
    <param pos="0" name="os.family" value="FortiOS"/>
    <param pos="0" name="os.product" value="FortiOS"/>
    <param pos="0" name="os.device" value="Firewall"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:fortinet:fortios:-"/>
    <param pos="0" name="hw.vendor" value="Fortinet"/>
    <param pos="0" name="hw.family" value="FortiGate"/>
    <param pos="0" name="hw.device" value="Firewall"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L519-L523 -->
  <fingerprint pattern="^Ubiquiti Networks$">
    <description>Generic products by Ubiquiti Networks</description>
    <example>Ubiquiti Networks</example>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L525-L531 -->
  <fingerprint pattern="^UniFi Security Gateway$">
    <description>Ubiquiti Security Gateway</description>
    <example>UniFi Security Gateway</example>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
    <param pos="0" name="hw.device" value="Router"/>
    <param pos="0" name="hw.product" value="UniFi Security Gateway"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L579-L587 -->
  <fingerprint pattern="^(?:UniFi NVR: Software Portal|airVision: \[NVR\] - Software Portal)$">
    <description>UniFi NVR for recording from UniFi video cameras</description>
    <example>UniFi NVR: Software Portal</example>
    <example>airVision: [NVR] - Software Portal</example>
    <param pos="0" name="hw.vendor" value="Ubiquiti"/>
    <param pos="0" name="hw.family" value="UniFi"/>
    <param pos="0" name="hw.product" value="UniFi NVR"/>
    <param pos="0" name="hw.device" value="DVR"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L599-L611 -->
  <fingerprint pattern="^USG60$">
    <description>Zyxel USG60 Unified Security Gateway</description>
    <example>USG60</example>
    <param pos="0" name="os.vendor" value="Zyxel"/>
    <param pos="0" name="os.product" value="USG60 firmware"/>
    <param pos="0" name="os.device" value="Firewall"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:zyxel:usg60_firmware:-"/>
    <param pos="0" name="hw.vendor" value="Zyxel"/>
    <param pos="0" name="hw.family" value="Unified Security Gateway"/>
    <param pos="0" name="hw.product" value="USG60"/>
    <param pos="0" name="hw.device" value="Firewall"/>
    <param pos="0" name="hw.cpe23" value="cpe:/h:zyxel:usg60:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L613-L625 -->
  <fingerprint pattern="^USG40$">
    <description>Zyxel USG40 Unified Security Gateway</description>
    <example>USG40</example>
    <param pos="0" name="os.vendor" value="Zyxel"/>
    <param pos="0" name="os.product" value="USG40 firmware"/>
    <param pos="0" name="os.device" value="Firewall"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:zyxel:usg40_firmware:-"/>
    <param pos="0" name="hw.vendor" value="Zyxel"/>
    <param pos="0" name="hw.family" value="Unified Security Gateway"/>
    <param pos="0" name="hw.product" value="USG40"/>
    <param pos="0" name="hw.device" value="Firewall"/>
    <param pos="0" name="hw.cpe23" value="cpe:/h:zyxel:usg40:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L641-L650 -->
  <fingerprint pattern="^RomPager Embedded Web Server Toolkit$">
    <description>Embedded HTTP server used by many vendors and device
      types, including APC, 3Com, Andover Controls, Cisco VoIP, D-Link,
      Extreme Networks, Foundry Networks, Konica Minolta, Kronos
      Timekeeper, McDATA, Netopia, Nortel Networks, Power Measurement Ltd,
      and Xerox.</description>
    <example>RomPager Embedded Web Server Toolkit</example>
    <param pos="0" name="service.vendor" value="Allegro Software"/>
    <param pos="0" name="service.product" value="RomPager"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L664-L673 -->
  <fingerprint pattern="^RouterOS router configuration page$">
    <description>MikroTik RouterOS router configuration page</description>
    <example>RouterOS router configuration page</example>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.product" value="RouterOS"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:mikrotik:routeros:-"/>
    <param pos="0" name="hw.vendor" value="MikroTik"/>
    <param pos="0" name="hw.device" value="Router"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L675-L683 -->
  <fingerprint pattern="^MikroTik SwOS$">
    <description>MikroTik SwOS switch configuration page</description>
    <example>MikroTik SwOS</example>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Switch"/>
    <param pos="0" name="os.product" value="SwOS"/>
    <param pos="0" name="hw.vendor" value="MikroTik"/>
    <param pos="0" name="hw.device" value="Switch"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L1081-L1093 -->
  <fingerprint pattern="^HP Integrated Lights-Out$">
    <description>HP Integrated Lights-Out</description>
    <example>HP Integrated Lights-Out</example>
    <param pos="0" name="hw.device" value="Lights Out Management"/>
    <param pos="0" name="hw.vendor" value="HP"/>
    <param pos="0" name="hw.product" value="iLO"/>
    <param pos="0" name="hw.cpe23" value="cpe:/h:hp:integrated_lights-out:-"/>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.device" value="Lights Out Management"/>
    <param pos="0" name="os.family" value="iLO"/>
    <param pos="0" name="os.product" value="iLO"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:integrated_lights-out_firmware:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L1095-L1107 -->
  <fingerprint pattern="^HP Integrated Lights-Out 2$">
    <description>HP Integrated Lights-Out 2</description>
    <example>HP Integrated Lights-Out 2</example>
    <param pos="0" name="hw.device" value="Lights Out Management"/>
    <param pos="0" name="hw.vendor" value="HP"/>
    <param pos="0" name="hw.product" value="iLO"/>
    <param pos="0" name="hw.cpe23" value="cpe:/h:hp:integrated_lights-out:-"/>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.device" value="Lights Out Management"/>
    <param pos="0" name="os.family" value="iLO"/>
    <param pos="0" name="os.product" value="iLO 2"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:integrated_lights-out_2_firmware:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L1986-L1992 -->
  <fingerprint pattern="^Grafana$">
    <description>Grafana Web Interface</description>
    <example>Grafana</example>
    <param pos="0" name="service.vendor" value="Grafana"/>
    <param pos="0" name="service.product" value="Grafana"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:grafana:grafana:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L2229-L2235 -->
  <fingerprint pattern="^Brother ([^\s]+) series$">
    <description>Brother Printers</description>
    <example hw.product="MFC-L5900DW">Brother MFC-L5900DW series</example>
    <param pos="0" name="hw.vendor" value="Brother"/>
    <param pos="0" name="hw.device" value="Printer"/>
    <param pos="1" name="hw.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L2877-L2884 -->
  <fingerprint pattern="^(?:Zabbix|.*: Zabbix)$">
    <description>Zabbix</description>
    <example>Zabbix</example>
    <example>appliance: Zabbix</example>
    <param pos="0" name="service.vendor" value="Zabbix"/>
    <param pos="0" name="service.product" value="Zabbix"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:zabbix:zabbix:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3714-L3721 -->
  <fingerprint pattern="^UPS Properties$">
    <description>APC UPS Network Card</description>
    <example>UPS Properties</example>
    <param pos="0" name="hw.vendor" value="APC"/>
    <param pos="0" name="hw.device" value="Power Device"/>
    <param pos="0" name="hw.product" value="UPS"/>
    <param pos="0" name="hw.certainty" value="0.5"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3723-L3730 -->
  <fingerprint pattern="^HP ([\w ]+) PostScript">
    <description>HP Printer</description>
    <example hw.product="Designjet T1200">HP Designjet T1200 PostScript - Supplies</example>
    <param pos="0" name="hw.vendor" value="HP"/>
    <param pos="0" name="hw.family" value="JetDirect"/>
    <param pos="0" name="hw.device" value="Printer"/>
    <param pos="1" name="hw.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3760-L3766 -->
  <fingerprint pattern="^Xerox (.{1,1000}) - \d+\.\d+\.\d+\.\d+$">
    <description>Xerox Color Printer</description>
    <example hw.product="Color 570">Xerox Color 570 - 100.100.100.101</example>
    <param pos="0" name="hw.vendor" value="Xerox"/>
    <param pos="0" name="hw.device" value="Printer"/>
    <param pos="1" name="hw.product"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3783-L3788 -->
  <fingerprint pattern="^Printer Administration$">
    <description>Weidmüller Printer</description>
    <example>Printer Administration</example>
    <param pos="0" name="hw.vendor" value="Weidmüller"/>
    <param pos="0" name="hw.device" value="Printer"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3939-L3951 -->
  <fingerprint pattern="^pfSense - Login$">
    <description>pfSense Firewall</description>
    <example>pfSense - Login</example>
    <param pos="0" name="service.vendor" value="pfSense"/>
    <param pos="0" name="service.product" value="pfSense"/>
    <param pos="0" name="service.device" value="Firewall"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:pfsense:pfsense:-"/>
    <param pos="0" name="service.component.vendor" value="nginx"/>
    <param pos="0" name="service.component.product" value="nginx"/>
    <param pos="0" name="service.component.cpe23" value="cpe:/a:f5:nginx:-"/>
    <param pos="0" name="os.vendor" value="pfSense"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/html_title.xml#L3953-L3965 -->
  <fingerprint pattern="^Netgate pfSense Plus - Login$">
    <description>pfSense Plus Firewall</description>
    <example>Netgate pfSense Plus - Login</example>
    <param pos="0" name="service.vendor" value="Netgate"/>
    <param pos="0" name="service.product" value="pfSense"/>
    <param pos="0" name="service.device" value="Firewall"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:netgate:pfsense:-"/>
    <param pos="0" name="service.component.vendor" value="nginx"/>
    <param pos="0" name="service.component.product" value="nginx"/>
    <param pos="0" name="service.component.cpe23" value="cpe:/a:f5:nginx:-"/>
    <param pos="0" name="os.vendor" value="pfSense"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
  </fingerprint>
</fingerprints>
```

### 6.6 `xml/ssh_banners.xml` (trechos)

```xml
<!-- Origem: https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml (trechos; cada bloco com suas linhas) — Copyright 2014-2015 Rapid7, Inc. — Licença BSD-2-Clause (ver licencas/17b-recog-LICENSE.txt) -->
<?xml version='1.0' encoding='UTF-8'?>
<fingerprints matches="ssh.banner" protocol="ssh" database_type="service" preference="0.90">
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L29-L42 -->
  <fingerprint pattern="^mpSSH_([\d\.]+)$">
    <description>HP Integrated Lights Out (iLO) usually bundled with HP servers</description>
    <example service.version="0.0.1">mpSSH_0.0.1</example>
    <param pos="0" name="service.vendor" value="HP"/>
    <param pos="0" name="service.product" value="iLO"/>
    <param pos="0" name="service.family" value="iLO"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="hw.vendor" value="HP"/>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.product" value="iLO"/>
    <param pos="0" name="os.family" value="iLO"/>
    <param pos="0" name="os.device" value="Lights Out Management"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:integrated_lights-out_firmware:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L73-L87 -->
  <fingerprint pattern="^OpenSSH_(2\.3\.0) (green@FreeBSD.org 20010321)$">
    <description>OpenSSH running on FreeBSD 4.3</description>
    <example service.version="2.3.0" openssh.comment="green@FreeBSD.org 20010321">OpenSSH_2.3.0 green@FreeBSD.org 20010321</example>
    <param pos="1" name="service.version"/>
    <param pos="2" name="openssh.comment"/>
    <param pos="0" name="service.vendor" value="OpenBSD"/>
    <param pos="0" name="service.family" value="OpenSSH"/>
    <param pos="0" name="service.product" value="OpenSSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:openbsd:openssh:{service.version}"/>
    <param pos="0" name="os.vendor" value="FreeBSD"/>
    <param pos="0" name="os.family" value="FreeBSD"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
    <param pos="0" name="os.version" value="4.3"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:freebsd:freebsd:4.3"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L89-L103 -->
  <fingerprint pattern="^OpenSSH_(2\.3\.0) (FreeBSD localisations 20010713)$">
    <description>OpenSSH running on FreeBSD 4.4</description>
    <example service.version="2.3.0" openssh.comment="FreeBSD localisations 20010713">OpenSSH_2.3.0 FreeBSD localisations 20010713</example>
    <param pos="1" name="service.version"/>
    <param pos="2" name="openssh.comment"/>
    <param pos="0" name="service.vendor" value="OpenBSD"/>
    <param pos="0" name="service.family" value="OpenSSH"/>
    <param pos="0" name="service.product" value="OpenSSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:openbsd:openssh:{service.version}"/>
    <param pos="0" name="os.vendor" value="FreeBSD"/>
    <param pos="0" name="os.family" value="FreeBSD"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
    <param pos="0" name="os.version" value="4.4"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:freebsd:freebsd:4.4"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L105-L119 -->
  <fingerprint pattern="^OpenSSH_(2\.9) (FreeBSD localisations 20011202)$">
    <description>OpenSSH running on FreeBSD 4.5</description>
    <example service.version="2.9" openssh.comment="FreeBSD localisations 20011202">OpenSSH_2.9 FreeBSD localisations 20011202</example>
    <param pos="1" name="service.version"/>
    <param pos="2" name="openssh.comment"/>
    <param pos="0" name="service.vendor" value="OpenBSD"/>
    <param pos="0" name="service.family" value="OpenSSH"/>
    <param pos="0" name="service.product" value="OpenSSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:openbsd:openssh:{service.version}"/>
    <param pos="0" name="os.vendor" value="FreeBSD"/>
    <param pos="0" name="os.family" value="FreeBSD"/>
    <param pos="0" name="os.product" value="FreeBSD"/>
    <param pos="0" name="os.version" value="4.5"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:freebsd:freebsd:4.5"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1593-L1607 -->
  <fingerprint pattern="^OpenSSH_(.*)_Mikrotik_v(.*)$">
    <description>OpenSSH on MikroTik</description>
    <example service.version="2.3.0" os.version="2.9">OpenSSH_2.3.0_Mikrotik_v2.9</example>
    <param pos="1" name="service.version"/>
    <param pos="2" name="os.version"/>
    <param pos="0" name="service.vendor" value="OpenBSD"/>
    <param pos="0" name="service.family" value="OpenSSH"/>
    <param pos="0" name="service.product" value="OpenSSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:openbsd:openssh:{service.version}"/>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.family" value="RouterOS"/>
    <param pos="0" name="os.product" value="RouterOS"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:mikrotik:routeros:{os.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1623-L1635 -->
  <fingerprint pattern="^OpenSSH_for_Windows_([\d.]+)$">
    <description>OpenSSH running on Windows</description>
    <example service.version="7.7">OpenSSH_for_Windows_7.7</example>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.vendor" value="OpenBSD"/>
    <param pos="0" name="service.family" value="OpenSSH"/>
    <param pos="0" name="service.product" value="OpenSSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:openbsd:openssh:{service.version}"/>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1706-L1716 -->
  <fingerprint pattern="^Cisco-(.*)$">
    <description>Cisco SSH banner (could be IOS or PIX), The version always seems to be 1.25</description>
    <example service.version="1.25">Cisco-1.25</example>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.vendor" value="Cisco"/>
    <param pos="0" name="service.product" value="SSH"/>
    <param pos="0" name="os.vendor" value="Cisco"/>
    <param pos="0" name="os.product" value="IOS"/>
    <param pos="0" name="os.certainty" value="0.8"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:cisco:ios:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1718-L1726 -->
  <fingerprint pattern="^CISCO_WLC$">
    <description>SSH banner from a Cisco WLC (WLC)</description>
    <example>CISCO_WLC</example>
    <param pos="0" name="service.vendor" value="Cisco"/>
    <param pos="0" name="service.product" value="SSH"/>
    <param pos="0" name="os.vendor" value="Cisco"/>
    <param pos="0" name="os.product" value="Wireless LAN Controller"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:cisco:wireless_lan_controller_software:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1776-L1780 -->
  <fingerprint pattern="^HUAWEI-(?:[\d\.]+)$">
    <description>Huawei generic</description>
    <example>HUAWEI-1.5</example>
    <param pos="0" name="hw.vendor" value="Huawei"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1782-L1789 -->
  <fingerprint pattern="^HUAWEI-UMG(\d+)">
    <description>Huawei Universal Media Gateway</description>
    <example hw.model="8900">HUAWEI-UMG8900</example>
    <param pos="0" name="hw.vendor" value="Huawei"/>
    <param pos="0" name="hw.product" value="Universal Media Gateway"/>
    <param pos="0" name="hw.device" value="Telecom"/>
    <param pos="1" name="hw.model"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L1791-L1804 -->
  <fingerprint pattern="^HUAWEI.VRP.([\d\.]+)$">
    <description>Huawei Versatile Routing Platform (VRP)</description>
    <example os.version="3.10" service.version="3.10">HUAWEI-VRP-3.10</example>
    <example os.version="8.0" service.version="8.0">HUAWEI_VRPV8.0</example>
    <param pos="0" name="service.vendor" value="Huawei"/>
    <param pos="0" name="service.family" value="VRP"/>
    <param pos="0" name="service.product" value="VRP"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="os.vendor" value="Huawei"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.family" value="VRP"/>
    <param pos="0" name="os.product" value="VRP"/>
    <param pos="1" name="os.version"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2022-L2034 -->
  <fingerprint pattern="^([0-9\.]{1,8}) SSH Secure Shell Windows NT Server$">
    <description>Unknown Windows SSH server</description>
    <example service.version="4.0.3">4.0.3 SSH Secure Shell Windows NT Server</example>
    <param pos="0" name="os.vendor" value="Microsoft"/>
    <param pos="0" name="os.family" value="Windows"/>
    <param pos="0" name="os.product" value="Windows"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:microsoft:windows:-"/>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.vendor" value="SSH Communications Security"/>
    <param pos="0" name="service.family" value="SSH Tectia Server"/>
    <param pos="0" name="service.product" value="SSH Tectia Server"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:ssh:tectia_server:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2087-L2094 -->
  <fingerprint pattern="^dropbear$">
    <description>Dropbear w/o version - http://matt.ucc.asn.au/dropbear/dropbear.html</description>
    <example>dropbear</example>
    <param pos="0" name="service.vendor" value="Dropbear SSH Project"/>
    <param pos="0" name="service.family" value="Dropbear"/>
    <param pos="0" name="service.product" value="Dropbear SSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:dropbear_ssh_project:dropbear_ssh:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2096-L2105 -->
  <fingerprint pattern="^dropbear_(.*)$">
    <description>Dropbear - http://matt.ucc.asn.au/dropbear/dropbear.html</description>
    <example service.version="2015.67">dropbear_2015.67</example>
    <example service.version="0.49">dropbear_0.49</example>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.vendor" value="Dropbear SSH Project"/>
    <param pos="0" name="service.family" value="Dropbear"/>
    <param pos="0" name="service.product" value="Dropbear SSH"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:dropbear_ssh_project:dropbear_ssh:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2191-L2198 -->
  <fingerprint pattern="^\S{1,16} SSH Secure Shell Tru64 UNIX$">
    <description>Digital/Compaq/HP Tru64 Unix</description>
    <example>3.2.0 SSH Secure Shell Tru64 UNIX</example>
    <param pos="0" name="os.vendor" value="HP"/>
    <param pos="0" name="os.family" value="Unix"/>
    <param pos="0" name="os.product" value="Tru64 Unix"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:hp:tru64_unix:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2200-L2208 -->
  <fingerprint pattern="^ROSSSH$">
    <description>MikroTik RouterOS sshd</description>
    <example>ROSSSH</example>
    <param pos="0" name="os.vendor" value="MikroTik"/>
    <param pos="0" name="os.device" value="Router"/>
    <param pos="0" name="os.family" value="RouterOS"/>
    <param pos="0" name="os.product" value="RouterOS"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:mikrotik:routeros:-"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2227-L2236 -->
  <fingerprint pattern="^libssh[-_]([\d.]+)$">
    <description>SSH server utilising libssh</description>
    <example service.version="0.6.0">libssh-0.6.0</example>
    <example service.version="0.8.0">libssh_0.8.0</example>
    <param pos="1" name="service.version"/>
    <param pos="0" name="service.family" value="libssh"/>
    <param pos="0" name="service.product" value="libssh"/>
    <param pos="0" name="service.vendor" value="libssh"/>
    <param pos="0" name="service.cpe23" value="cpe:/a:libssh:libssh:{service.version}"/>
  </fingerprint>
  <!-- https://github.com/rapid7/recog/blob/f1191e24332c51d6a3d98457f64fba8dec340784/xml/ssh_banners.xml#L2259-L2270 -->
  <fingerprint pattern="^Zyxel SSH server$">
    <description>Zyxel Firewall SSH service</description>
    <example>Zyxel SSH server</example>
    <param pos="0" name="service.vendor" value="Zyxel"/>
    <param pos="0" name="service.family" value="Zywall"/>
    <param pos="0" name="os.vendor" value="Zyxel"/>
    <param pos="0" name="os.product" value="ZyNOS firmware"/>
    <param pos="0" name="os.cpe23" value="cpe:/o:zyxel:zynos_firmware:-"/>
    <param pos="0" name="hw.vendor" value="Zyxel"/>
    <param pos="0" name="hw.device" value="Firewall"/>
    <param pos="0" name="hw.family" value="Unified Security Gateway"/>
  </fingerprint>
</fingerprints>
```
