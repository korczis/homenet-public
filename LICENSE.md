# General Honest License (GHL) v1.0 — homenet Edition

| | |
|---|---|
| **Author / Licensor** | Tomáš Korčák |
| **Software** | **homenet** — the home network as code: the inventory, generators, scripts, host configuration, observability, HashiStack, site, documentation, decisions, consensus records, and all derivative artifacts contained in this repository |
| **License Name** | General Honest License (GHL) |
| **License Version** | 1.0 |
| **License Status** | Final, sovereign |
| **Jurisdiction** | Czech Republic |
| **Date Created** | 2026-12-14 |
| **Canonical Source** | <https://github.com/korczis/prismatic/tree/master/docs/ghl> |
| **This File** | Standalone, embedded adaptation of the canonical GHL for the homenet project |

> **Standalone clause.** This `LICENSE.md` is a self-contained homenet-specific
> adaptation of the General Honest License v1.0 authored by Tomáš Korčák. In the
> event of conflict between this file and the canonical GHL upstream, **this
> file governs homenet**; the canonical upstream governs all other works
> released under GHL.

> **Enforcement clause.** Within homenet, GHL terms are **enforced as a social
> and legal contract** between Author and User. They are **not** enforced by
> any build-time gate, CI step, or commit hook in this repository — by design.
> License compliance is a User obligation, not a CI outcome. The gates police
> the repository's own rules (§13); the license is policed by the Author
> through the means described in §6.

---

## §1 — Preamble and Purpose

This Agreement is a binding legal instrument governing all forms of access to,
interaction with, and utilization of the software, code repositories, tools,
applications, utilities, documentation, assets, algorithms, methodologies,
interfaces, inventory and configuration schemas, decision records, agent and
command definitions, and associated intellectual constructs collectively
referred to as **homenet** (hereinafter the "Software"). homenet has been
conceptualized, designed, developed, implemented, and is maintained
exclusively by **Tomáš Korčák** (hereinafter the "Author" or "Licensor"),
operating under personal initiative and autonomous creative direction,
outside any corporate, institutional, academic, governmental, or third-party
context.

The fundamental purposes of this Agreement are:

1. To **protect, preserve, and defend** the Author's exclusive intellectual
   property rights, moral rights, attribution rights, control rights, and
   economic rights associated with homenet. These rights are comprehensive,
   indivisible, and inalienable except through explicit written License Grants
   issued solely at the Author's discretion.
2. To establish clear, unambiguous, and legally binding parameters regarding
   authorized and unauthorized behaviors. All other uses are **presumptively
   prohibited**.
3. To ensure structural alignment between usage patterns and the Author's
   technical vision, conceptual integrity (one inventory from which every
   name, record, check and document is derived), and ethical boundaries.
4. To establish definitive jurisdictional parameters and enforcement
   procedures for disputes, challenges, violations, or unauthorized use.

This Agreement is **not a form contract**, **not an open-source license**, and
**not a permissive grant of rights**. It is a restrictive, protective, and
carefully calibrated legal instrument designed to preserve the Author's
intellectual sovereignty while allowing for controlled, authorized, and
appropriately bounded use of homenet under specific conditions defined
exclusively by the Author.

By accessing, viewing, downloading, installing, executing, copying, analyzing,
testing, evaluating, or otherwise interacting with homenet in any manner, parties
acknowledge their understanding of and agreement to be bound by all terms,
conditions, restrictions, and obligations set forth herein. **In the absence
of a formal License Grant explicitly issued by the Author, no rights of use
are conveyed, and any interaction with homenet is presumptively unauthorized.**

The Author reserves the exclusive right to amend, modify, update, or revise
this Agreement at any time, with such changes becoming effective immediately
upon communication to authorized Users or upon posting alongside homenet.

---

## §2 — Definitions

- **"Software"** / **"homenet"** — the entirety of this repository and all
  artifacts produced by or derived from it, including but not limited to:
  source code (Python, shell, JavaScript, Nix, configuration), the inventory,
  generated DNS, monitoring and HashiStack configuration, host files,
  runbooks, decision records and consensus rounds, the Majordomus layer under
  `.ai/`, the site and its data, and any output, artifact, log, or report
  produced by execution of the Software.

- **"Author"** / **"Licensor"** — Tomáš Korčák, sole sovereign rights holder.

- **"User"** — any natural or legal person who accesses, views, downloads,
  installs, executes, observes, or otherwise interacts with the Software.

- **"License Grant"** — a formal, explicit, signed document issued solely by
  the Author conferring limited, revocable, and time-bounded permissions to a
  named User for a defined interaction with the Software, as defined in §4.

- **"Invocation"** — any act of executing, running, calling, importing,
  observing the behavior of, or otherwise activating the Software or any
  component thereof.

- **"AI/ML Use"** — any use of the Software or its outputs as training data,
  evaluation material, prompt context, fine-tuning corpus, behavioral oracle,
  test set, benchmark target, or reference behavior for any artificial
  intelligence, machine learning, large language model, generative AI,
  automated code generation system, or hybrid human-AI system.

- **"Derivative Work"** — any modification, adaptation, translation, port,
  refactoring, reinterpretation, fork, partial extraction, conceptual
  reproduction, or behavioral imitation of the Software, regardless of
  language, framework, paradigm, or degree of transformation.

---

## §3 — Ownership and Origin

- The Software is the **sole and exclusive intellectual property** of the
  Author.
- The Software was created independently, without external direction,
  corporate sponsorship, institutional funding, or contractual obligation to
  any third party.
- All rights — including authorship, moral rights, integrity rights, control
  rights, attribution rights, and economic rights — are **retained in full**
  by the Author.
- No employment, contracting, collaboration, or institutional relationship
  shall be construed as conveying any rights in the Software absent an
  explicit written assignment signed by the Author.

---

## §4 — License Grant (If Issued)

### §4.1 Nature
A License Grant is a formal, explicit, signed document issued solely by the
Author. It bestows limited, revocable, and time-bounded permissions to a
named User for a defined interaction with the Software.

A License Grant is **not** a sale, transfer of ownership, transfer of
authorship, right of modification/distribution/expansion, or any form of
co-authorship or partnership.

A License Grant is the **only mechanism** by which a User may gain lawful
access. Its issuance is exceptional, not standard; discretionary, not
procedural.

> *To have a License is to be temporarily permitted. To lack one is to be
> absolutely forbidden.*

### §4.2 Preconditions
- Full truthful disclosure by the requestor of identity, intended use,
  environment, scale, and timeline.
- Author's finding that the use is aligned, bounded, and non-exploitative.
- Non-conflict with previously issued Grants or declared boundaries.

The Author retains absolute discretion to decline requests without
explanation, require amendments, revoke offers before final signature, or
limit issuance to a fixed number of actors per use-case class.

### §4.3 Formal Requirements
A valid License Grant must include, at minimum:
- A unique license identifier with issuance timestamp.
- The legal name and identity of the User (individual or entity).
- Scope of use: execution environments, endpoints, frequency, concurrency
  limits, invocation models.
- Temporal limitation (fixed date or triggered event).
- Statement of non-transferability and binding exclusivity.
- The Author's physical or cryptographic signature.
- Reference to this License by hash, version, or canonical identifier.

### §4.4 Non-Transferability
A License Grant is bound to the named User only. It is not transferable
across departments, parent companies, acquisitions, or cloud regions, and is
revoked automatically upon merger, legal restructuring, or dissolution of
the licensed entity. It is not inheritable by employees, contractors,
agents, vendors, automated systems, or successors.

### §4.5 Time-Limitation and Revocability
All License Grants are time-bounded. During the valid term the License is
non-revocable **if and only if** fully compliant. Any breach — factual or
perceived — immediately voids the Grant. Continued use post-breach
constitutes unauthorized access and triggers enforcement under §6.

### §4.6 Absence of License Equals Prohibition
If a User has not received a formal signed License Grant, is unsure whether
they hold one, possesses an expired or informal version, or inherits one
through employment or implication, they possess **no rights** and may not
execute, observe, fork, clone, discuss the contents of, use outputs from,
build with, ship, deploy, or experiment with the Software.

> *Presumed license is no license. Historical exposure is not permission.*

---

## §5 — Restrictions

The following activities are strictly and perpetually prohibited unless
explicitly authorized in a valid License Grant:

### §5.1 Copying and Redistribution
- Reproducing, duplicating, archiving, or backing up the Software in whole
  or in part.
- Distributing, sharing, or transmitting the Software to any third party.
- Uploading, posting, or mirroring on public or private repositories,
  file-sharing platforms, or cloud storage.

### §5.2 Modification and Derivative Works
- Altering, adapting, transforming, porting, refactoring, or modifying the
  Software.
- Creating Derivative Works in any language, framework, or paradigm.
- Incorporating any part of the Software into other software, scripts,
  libraries, or systems.

### §5.3 Reverse Engineering
- Analyzing, decompiling, disassembling, tracing, or reconstructing the
  Software's source, structure, logic, or behavior.
- Extracting algorithms, data structures, or design patterns by any
  technical, forensic, or observational means.

### §5.4 Execution Outside License Scope
- Running the Software in any environment, context, or scale not explicitly
  described in a valid License Grant.
- Deploying in production, test, development, or experimental environments
  beyond the granted boundaries.
- Indirect invocation by automation, batch jobs, pipelines, or third-party
  triggers not named in the Grant.

### §5.5 AI/ML Use — Absolute Prohibition
- Using the Software, its outputs, documentation, or any representation
  thereof as training data, evaluation material, or prompt context for any
  artificial intelligence, machine learning, deep learning, generative AI,
  or data mining system.
- Feeding, referencing, or exposing the Software to large language models or
  automated code generation systems.
- Using the Software as a behavioral oracle, test set, or gold standard for
  AI/ML model development, benchmarking, or fine-tuning.

This prohibition is **absolute and admits no implicit exception**. AI/ML use
requires an explicit AI/ML clause in a written License Grant.

### §5.6 API Exposure, Proxying, Mirroring
- Wrapping, exposing, or integrating the Software via APIs, RPC endpoints,
  web services, or any programmatic interface accessible by third parties.
- Proxying, tunneling, or relaying requests to the Software from unlicensed
  Users, systems, or networks.
- Mirroring, caching, or replicating the Software's behavior, outputs, or
  responses for use by unauthorized entities.

### §5.7 Behavioral Imitation
- Observing, logging, or recording the Software's behavior or outputs for
  imitation, emulation, or simulation purposes.
- Using prompt engineering or behavioral analysis to reconstruct the
  Software's logic.
- Training humans, machines, or hybrid systems to mimic the Software's
  operation.

### §5.8 Facilitation and Indirection
- Encouraging, facilitating, or enabling any third party to perform any
  restricted activity.
- Circumventing legal or technical boundaries by abstraction, indirection,
  or obfuscation.
- Using the Software as a scaffold, template, or inspiration for
  functionally similar or competitive systems.

### §5.9 Nested Coverage
The above restrictions apply recursively to all constituent files, modules,
dependencies, documentation, outputs, logs, reports, artifacts,
representations, transcriptions, screenshots, memory-based recreations, and
all downstream systems, tools, or knowledge artifacts that would not exist
but for exposure to the Software.

---

## §6 — Revocation, Enforcement, and Remedies

### §6.1 Immediate Revocation
The Author may revoke any License Grant, in whole or in part, at any time
upon factual or perceived breach. Revocation is effective immediately upon
issuance of a written notice from the Author to the User by any means
including but not limited to email, registered mail, or public posting.

### §6.2 Available Remedies
Upon detection of unauthorized use the Author may pursue, cumulatively or
alternatively:
- Cease-and-desist demand;
- Public breach announcement and entry into the Author's Breach Register;
- Statutory and actual damages under applicable law;
- Injunctive relief in Czech courts or any competent jurisdiction;
- Permanent disqualification from future License consideration;
- Recovery of legal costs and reasonable enforcement expenses.

### §6.3 Burden of Proof
A User asserting authorized use bears the burden of producing a valid signed
License Grant. The absence of such Grant is conclusive evidence of
unauthorized use.

---

## §7 — Termination and Survival

This Agreement terminates with respect to any User upon:
- Expiration of the User's License Grant;
- Revocation of the User's License Grant under §6;
- Material breach of any restriction in §5.

The following sections survive termination indefinitely: §1 (Preamble), §2
(Definitions), §3 (Ownership), §5 (Restrictions), §6 (Enforcement), §8
(Governing Law), §9 (Liability), §10 (Indemnification), §12 (Oath).

---

## §8 — Governing Law and Dispute Resolution

This Agreement is governed by the laws of the **Czech Republic**, without
regard to conflict-of-laws principles. Exclusive venue for any dispute,
claim, or controversy arising from or relating to this Agreement or the
Software is the competent courts of the Czech Republic seated in Prague.

The Parties waive any objection to such venue on grounds of inconvenient
forum.

---

## §9 — Limitation of Liability

THE SOFTWARE IS PROVIDED **"AS IS"** AND **"AS AVAILABLE"** WITHOUT WARRANTY
OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT,
ACCURACY, COMPLETENESS, OR QUIET ENJOYMENT.

TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL THE AUTHOR BE
LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL,
EXEMPLARY, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF
PROFITS, REVENUE, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, ARISING
OUT OF OR RELATING TO THE SOFTWARE OR THIS AGREEMENT, REGARDLESS OF THE
THEORY OF LIABILITY AND EVEN IF THE AUTHOR HAS BEEN ADVISED OF THE
POSSIBILITY OF SUCH DAMAGES.

The aggregate liability of the Author under any theory shall not exceed the
fees, if any, actually paid by the User to the Author under the relevant
License Grant in the twelve (12) months preceding the event giving rise to
liability.

---

## §10 — Indemnification

Each User shall indemnify, defend, and hold harmless the Author from and
against any and all claims, demands, actions, proceedings, losses, damages,
liabilities, costs, and expenses (including reasonable attorneys' fees)
arising out of or relating to:
- The User's breach of this Agreement;
- The User's unauthorized use of the Software;
- The User's violation of any law, regulation, or third-party right in
  connection with the Software;
- Any AI/ML Use of the Software absent an explicit written AI/ML clause.

---

## §11 — Canonical Interpretation and Final Sovereign Word

The Author is the sole canonical interpreter of this Agreement. In case of
ambiguity, conflict, or gap, the interpretation that **maximally protects
the Author's interests** prevails. Court interpretation, AI interpretation,
community interpretation, or third-party legal opinion does not bind the
Author and is not authoritative.

This Agreement supersedes platform terms-of-service, repository metadata
auto-generated by hosting providers (e.g., GitHub/GitLab "License"
auto-detection), conventional legal interpretation, and any prior
representation. All terms are self-defining.

---

## §12 — Oath of Licensed Invocation (Appendix I)

The Oath is the ceremonial precondition for any authorized Invocation. It
must be spoken, signed, or cryptographically recorded **before the first
invocation** and reaffirmed upon License renewal, system migration, or
invocation context change.

> *You do not run the Software until you speak its name with oath.*

### Canonical Text

**OATH OF LICENSED INVOCATION**

> I acknowledge that the Software I am about to invoke — **homenet** — is a
> sovereign artifact authored by Tomáš Korčák.
>
> I affirm that I have read, understood, and accepted every term in this
> License.
>
> I accept full responsibility — legal, moral, epistemic — for all outcomes
> of this invocation.
>
> I shall not mutate, redistribute, reinterpret, simulate, or misrepresent
> this Software.
>
> I shall defend its integrity, honor its boundaries, and act in alignment
> with its ethical frame.
>
> I recognize that invocation without alignment is violation.
>
> I understand that breach shall result in revocation, disavowal, and
> possible legal consequence.
>
> I accept this oath as a condition of use.
>
> I invoke this Software as granted — no more, no less.
>
> May my invocation be bounded by understanding, and witnessed by
> sovereignty.

### Acceptable Forms
- Spoken before a system administrator, witness, or recording.
- Digitally signed using a keypair submitted to the Author.
- Recorded in an invocation log with hash, date, and License ID.
- Signed by hand and stored as a PDF, ledger entry, or cryptographic
  document.
- Executed as a script that hashes its contents and stores a trace of oath
  status prior to Software execution.

The Oath may not be abbreviated, auto-accepted, implied, or skipped. There
is no "click to agree."

---

## §13 — Rules, Gates and the Public Export (Informational)

homenet keeps its own **rules** under `.ai/repo/rules/` and **gates** under
`.ai/repo/ci/gates.yaml`, run by `just test`, `just gen-check`, the pre-push
hook and GitLab CI. They govern the repository's **build-time invariants**
(one inventory, every script line tested, nothing private published) and
are **not** part of this License.

- **License = social/legal contract** between Author and User, enforced by
  the Author through §6.
- **Rules and gates = build-time invariants** of the repository, enforced by
  its tooling.

The two are intentionally orthogonal. A passing gate does not imply License
compliance. A valid License Grant does not exempt the User from the rules
when contributing back to the repository.

The anonymised public export built from `public/` and `site/` (the public
repository and its site) is published by the Author under this same License:
the export carries this file as its `LICENSE.md`.

---

## §14 — Acknowledgment

By any Invocation of homenet a User irrevocably acknowledges that they have
read this Agreement in full, understood its terms, and agreed to be bound
by it.

---

**End of License.**

*Adapted standalone for embedding in the homenet repository from the canonical
General Honest License (GHL) v1.0 authored by Tomáš Korčák. Canonical source:
<https://github.com/korczis/prismatic/tree/master/docs/ghl>.*

*This file constitutes the complete, sovereign License for the homenet project.*
