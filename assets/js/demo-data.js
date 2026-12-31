/**
 * Curated demo snapshots for 8 well-known pharmaceutical & bioactive molecules.
 * Used as instant initial catalog cards AND automatic offline fallback.
 * Clicking any card or searching runs the live 5-API → n8n/PHP → OpenAI pipeline!
 */
window.MOLECUFLOW_DEMO_DATA = [
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "aspirin",
      name: "Aspirin",
      formula: "C9H8O4",
      molecular_weight: 180.16,
      iupac_name: "2-acetyloxybenzoic acid",
      smiles: "CC(=O)OC1=CC=CC=C1C(=O)O",
      inchi_key: "BSYNRYMUTXBXSQ-UHFFFAOYSA-N",
      cid: 2244,
      chembl_id: "CHEMBL25",
      max_phase: 4,
      first_approval: 1950,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/PNG?image_size=480x480",
      xlogp: 1.2,
      tpsa: 63.6,
      h_bond_donors: 1,
      h_bond_acceptors: 4,
      rotatable_bonds: 3,
      complexity: 212,
      ro5_violations: 0,
      qed_weighted: 0.55,
      aromatic_rings: 1
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Aspirin (C9H8O4) is a foundational nonsteroidal anti-inflammatory drug (NSAID) and antiplatelet agent with over 70 years of clinical use. It achieves rapid oral bioavailability with zero Lipinski Rule of Five violations and remains a global benchmark molecule in cardiovascular and analgesic care.",
      therapeutic_category: "Nonsteroidal Anti-Inflammatory Drug (NSAID) · Antiplatelet",
      mechanism_of_action: "Irreversibly acetylates cyclooxygenase (COX-1 and COX-2) enzymes, inhibiting prostaglandin and thromboxane A2 synthesis.",
      key_highlights: [
        "Lipinski Rule of Five compliant (0 violations) — strong oral absorption.",
        "Dual clinical profile: analgesic/antipyretic & low-dose cardiovascular protection.",
        "Low molecular weight (180.16 g/mol) with well-established synthesis & stability.",
        "Extensively documented across all 5 international registries."
      ],
      safety_overview: "Standard NSAID gastrointestinal bleeding and Reye's syndrome warnings apply; consult official FDA prescribing labeling for dosing restrictions.",
      plain_explanation: "Aspirin is a classic, affordable medicine used worldwide to ease pain, lower fever, and reduce the risk of blood clots in heart patients.",
      confidence_score: 97
    },
    sources: {
      pubchem: { cid: 2244, formula: "C9H8O4", molecular_weight: 180.16, iupac_name: "2-acetyloxybenzoic acid", smiles: "CC(=O)OC1=CC=CC=C1C(=O)O", inchi_key: "BSYNRYMUTXBXSQ-UHFFFAOYSA-N", xlogp: 1.2, tpsa: 63.6, h_bond_donors: 1, h_bond_acceptors: 4, rotatable_bonds: 3, complexity: 212, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/2244" },
      chembl: { chembl_id: "CHEMBL25", pref_name: "ASPIRIN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1950, oral: true, parenteral: false, topical: true, ro5_violations: 0, qed_weighted: 0.55, aromatic_rings: 1, psa: 63.6, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL25/" },
      openfda: { brand_names: ["ASPIRIN", "BAYER ASPIRIN", "ECOTRIN"], generic_names: ["ASPIRIN"], manufacturers: ["Bayer HealthCare LLC"], routes: ["ORAL"], pharm_class_epc: ["Nonsteroidal Anti-inflammatory Drug", "Platelet Aggregation Inhibitor"], indications: "Temporary relief of minor aches, pains, fever, and physician-directed cardiovascular risk reduction.", warnings: "May cause severe stomach bleeding. Children and teenagers recovering from flu-like symptoms should not use this product." },
      clinicaltrials: { total_count: 2400, studies: [{ nct_id: "NCT01038583", title: "ASPREE — Aspirin in Reducing Events in the Elderly", status: "COMPLETED", phases: ["PHASE4"], conditions: ["Cardiovascular Disease"], url: "https://clinicaltrials.gov/study/NCT01038583" }] },
      europepmc: { hit_count: 185000, articles: [{ pmid: "30221596", title: "Effect of Aspirin on Cardiovascular Events and Bleeding in the Healthy Elderly", journal: "N Engl J Med", year: "2018", cited_by: 1420, url: "https://europepmc.org/article/MED/30221596" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "metformin",
      name: "Metformin",
      formula: "C4H11N5",
      molecular_weight: 129.16,
      iupac_name: "3-(diaminomethylidene)-1,1-dimethylguanidine",
      smiles: "CN(C)C(=N)NC(=N)N",
      inchi_key: "XZWYZAMBEMSTOH-UHFFFAOYSA-N",
      cid: 4091,
      chembl_id: "CHEMBL1431",
      max_phase: 4,
      first_approval: 1995,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/4091/PNG?image_size=480x480",
      xlogp: -0.5,
      tpsa: 88.9,
      h_bond_donors: 3,
      h_bond_acceptors: 2,
      rotatable_bonds: 2,
      complexity: 124,
      ro5_violations: 0,
      qed_weighted: 0.25,
      aromatic_rings: 0
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Metformin (C4H11N5) is the first-line biguanide antihyperglycemic molecule for Type 2 diabetes mellitus worldwide. Its compact hydrophilic structure supports renal elimination without hepatic metabolism, making it one of the most studied metabolic compounds globally.",
      therapeutic_category: "Biguanide Antihyperglycemic · Metabolic",
      mechanism_of_action: "Activates AMPK signaling and inhibits hepatic gluconeogenesis, lowering fasting blood glucose and improving peripheral insulin sensitivity.",
      key_highlights: [
        "Compact molecular weight (129.16 g/mol) and hydrophilic logP (-0.5).",
        "First-line therapy across major international diabetes guidelines.",
        "Zero Lipinski RO5 violations; available in immediate- and extended-release oral forms.",
        "High global clinical trial footprint across oncology, PCOS, and longevity research."
      ],
      safety_overview: "Carries FDA boxed warning regarding rare lactic acidosis, especially in severe renal impairment (eGFR < 30 mL/min/1.73m²).",
      plain_explanation: "Metformin is a widely prescribed oral diabetes medicine that helps the liver produce less sugar and helps the body respond better to insulin.",
      confidence_score: 96
    },
    sources: {
      pubchem: { cid: 4091, formula: "C4H11N5", molecular_weight: 129.16, iupac_name: "3-(diaminomethylidene)-1,1-dimethylguanidine", smiles: "CN(C)C(=N)NC(=N)N", inchi_key: "XZWYZAMBEMSTOH-UHFFFAOYSA-N", xlogp: -0.5, tpsa: 88.9, h_bond_donors: 3, h_bond_acceptors: 2, rotatable_bonds: 2, complexity: 124, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/4091" },
      chembl: { chembl_id: "CHEMBL1431", pref_name: "METFORMIN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1995, oral: true, parenteral: false, topical: false, ro5_violations: 0, qed_weighted: 0.25, aromatic_rings: 0, psa: 88.9, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL1431/" },
      openfda: { brand_names: ["GLUCOPHAGE", "GLUMETZA", "FORTAMET"], generic_names: ["METFORMIN HYDROCHLORIDE"], manufacturers: ["Bristol-Myers Squibb"], routes: ["ORAL"], pharm_class_epc: ["Biguanide"], indications: "Adjunct to diet and exercise to improve glycemic control in adults and pediatric patients with type 2 diabetes mellitus.", warnings: "Boxed Warning: Lactic acidosis can occur due to metformin accumulation in patients with significant renal impairment." },
      clinicaltrials: { total_count: 3450, studies: [{ nct_id: "NCT00004992", title: "Diabetes Prevention Program (DPP)", status: "COMPLETED", phases: ["PHASE3"], conditions: ["Type 2 Diabetes"], url: "https://clinicaltrials.gov/study/NCT00004992" }] },
      europepmc: { hit_count: 92000, articles: [{ pmid: "11832527", title: "Reduction in the incidence of type 2 diabetes with lifestyle intervention or metformin", journal: "N Engl J Med", year: "2002", cited_by: 16500, url: "https://europepmc.org/article/MED/11832527" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "ibuprofen",
      name: "Ibuprofen",
      formula: "C13H18O2",
      molecular_weight: 206.28,
      iupac_name: "2-[4-(2-methylpropyl)phenyl]propanoic acid",
      smiles: "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O",
      inchi_key: "HEFNNWSXXWATRW-UHFFFAOYSA-N",
      cid: 3672,
      chembl_id: "CHEMBL521",
      max_phase: 4,
      first_approval: 1974,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/3672/PNG?image_size=480x480",
      xlogp: 3.5,
      tpsa: 37.3,
      h_bond_donors: 1,
      h_bond_acceptors: 2,
      rotatable_bonds: 4,
      complexity: 203,
      ro5_violations: 0,
      qed_weighted: 0.82,
      aromatic_rings: 1
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Ibuprofen (C13H18O2) is a widely utilized propionic acid derivative NSAID with an exceptionally high drug-likeness score (QED 0.82). Approved across oral, intravenous, and topical formulations for pain, inflammation, and fever relief.",
      therapeutic_category: "Propionic Acid NSAID · Analgesic & Antipyretic",
      mechanism_of_action: "Reversibly inhibits COX-1 and COX-2 enzymes, decreasing prostaglandin synthesis responsible for pain, fever, and inflammation.",
      key_highlights: [
        "High QED weighted drug-likeness score (0.82) with 0 RO5 violations.",
        "Low TPSA (37.3 Å²) supports rapid membrane permeability.",
        "Multi-route commercial availability: oral, IV, and topical gels.",
        "Essential Medicine designation with mature global supply chain."
      ],
      safety_overview: "Standard NSAID cardiovascular thrombotic and gastrointestinal bleeding precautions apply, particularly in prolonged high-dose therapy.",
      plain_explanation: "Ibuprofen is an everyday anti-inflammatory pain reliever commonly used for headaches, muscle soreness, arthritis, and fever.",
      confidence_score: 96
    },
    sources: {
      pubchem: { cid: 3672, formula: "C13H18O2", molecular_weight: 206.28, iupac_name: "2-[4-(2-methylpropyl)phenyl]propanoic acid", smiles: "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O", inchi_key: "HEFNNWSXXWATRW-UHFFFAOYSA-N", xlogp: 3.5, tpsa: 37.3, h_bond_donors: 1, h_bond_acceptors: 2, rotatable_bonds: 4, complexity: 203, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/3672" },
      chembl: { chembl_id: "CHEMBL521", pref_name: "IBUPROFEN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1974, oral: true, parenteral: true, topical: true, ro5_violations: 0, qed_weighted: 0.82, aromatic_rings: 1, psa: 37.3, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL521/" },
      openfda: { brand_names: ["ADVIL", "MOTRIN"], generic_names: ["IBUPROFEN"], manufacturers: ["Haleon", "Johnson & Johnson"], routes: ["ORAL", "INTRAVENOUS"], pharm_class_epc: ["Nonsteroidal Anti-inflammatory Drug"], indications: "Relief of mild to moderate pain, dysmenorrhea, fever, and signs/symptoms of rheumatoid arthritis and osteoarthritis.", warnings: "Boxed Warning: NSAIDs cause increased risk of serious cardiovascular thrombotic events and serious GI adverse events." },
      clinicaltrials: { total_count: 1620, studies: [{ nct_id: "NCT02022982", title: "Comparative Safety of Oral Ibuprofen Formulations", status: "COMPLETED", phases: ["PHASE4"], conditions: ["Acute Pain"], url: "https://clinicaltrials.gov/study/NCT02022982" }] },
      europepmc: { hit_count: 68400, articles: [{ pmid: "20400818", title: "Ibuprofen pharmacology, efficacy, and safety profile", journal: "Clin Ther", year: "2010", cited_by: 410, url: "https://europepmc.org/article/MED/20400818" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "atorvastatin",
      name: "Atorvastatin",
      formula: "C33H35FN2O5",
      molecular_weight: 558.6,
      iupac_name: "(3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid",
      smiles: "CC(C)C1=C(C(=C(N1CC[C@H](C[C@H](CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4",
      inchi_key: "XUKUURHRXDUEBC-KAYWLYCHSA-N",
      cid: 60823,
      chembl_id: "CHEMBL1487",
      max_phase: 4,
      first_approval: 1996,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/60823/PNG?image_size=480x480",
      xlogp: 5.7,
      tpsa: 112,
      h_bond_donors: 4,
      h_bond_acceptors: 6,
      rotatable_bonds: 12,
      complexity: 882,
      ro5_violations: 2,
      qed_weighted: 0.21,
      aromatic_rings: 4
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Atorvastatin (C33H35FN2O5) is a high-potency synthetic statin lipid-lowering agent widely recognized as one of the most impactful cardiovascular therapeutics ever developed. Despite two Lipinski RO5 deviations due to its size (558.6 g/mol), optimized oral formulation delivers strong clinical efficacy.",
      therapeutic_category: "HMG-CoA Reductase Inhibitor (Statin)",
      mechanism_of_action: "Competitively inhibits HMG-CoA reductase in the liver, upregulating LDL receptors and markedly reducing circulating LDL cholesterol.",
      key_highlights: [
        "Higher molecular complexity (882) with 4 aromatic rings & chiral dihydroxy heptanoic side chain.",
        "Blockbuster cardiovascular molecule first approved in 1996.",
        "Reports 2 Lipinski RO5 violations (MW > 500, XLogP > 5) yet strong clinical exposure.",
        "Supported by extensive Phase 4 outcomes trials globally."
      ],
      safety_overview: "Monitor liver enzymes and counsel patients regarding rare myopathy or rhabdomyolysis; contraindicated in active liver disease.",
      plain_explanation: "Atorvastatin is a leading cholesterol-lowering medication designed to protect against heart attacks and strokes.",
      confidence_score: 95
    },
    sources: {
      pubchem: { cid: 60823, formula: "C33H35FN2O5", molecular_weight: 558.6, iupac_name: "(3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid", smiles: "CC(C)C1=C(C(=C(N1CC[C@H](C[C@H](CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4", inchi_key: "XUKUURHRXDUEBC-KAYWLYCHSA-N", xlogp: 5.7, tpsa: 112, h_bond_donors: 4, h_bond_acceptors: 6, rotatable_bonds: 12, complexity: 882, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/60823" },
      chembl: { chembl_id: "CHEMBL1487", pref_name: "ATORVASTATIN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1996, oral: true, parenteral: false, topical: false, ro5_violations: 2, qed_weighted: 0.21, aromatic_rings: 4, psa: 111.79, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL1487/" },
      openfda: { brand_names: ["LIPITOR"], generic_names: ["ATORVASTATIN CALCIUM"], manufacturers: ["Pfizer / Viatris"], routes: ["ORAL"], pharm_class_epc: ["HMG-CoA Reductase Inhibitor"], indications: "Reduction of cardiovascular event risk and treatment of primary hyperlipidemia and mixed dyslipidemia.", warnings: "Rare immune-mediated necrotizing myopathy, rhabdomyolysis, and persistent hepatic transaminase elevations." },
      clinicaltrials: { total_count: 1480, studies: [{ nct_id: "NCT00327691", title: "ASCOT Lipid-Lowering Arm Follow-Up", status: "COMPLETED", phases: ["PHASE3"], conditions: ["Hypercholesterolemia"], url: "https://clinicaltrials.gov/study/NCT00327691" }] },
      europepmc: { hit_count: 42300, articles: [{ pmid: "15249219", title: "Primary prevention of cardiovascular disease with atorvastatin in type 2 diabetes", journal: "Lancet", year: "2004", cited_by: 5200, url: "https://europepmc.org/article/MED/15249219" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "amoxicillin",
      name: "Amoxicillin",
      formula: "C16H19N3O5S",
      molecular_weight: 365.4,
      iupac_name: "(2S,5R,6R)-6-[[(2R)-2-amino-2-(4-hydroxyphenyl)acetyl]amino]-3,3-dimethyl-7-oxo-4-thia-1-azabicyclo[3.2.0]heptane-2-carboxylic acid",
      smiles: "CC1([C@@H](N2[C@H](S1)[C@@H](C2=O)NC(=O)[C@@H](C3=CC=C(C=C3)O)N)C(=O)O)C",
      inchi_key: "LSQZJPLWGOSFHI-WDCZJNDASA-N",
      cid: 33613,
      chembl_id: "CHEMBL1082",
      max_phase: 4,
      first_approval: 1974,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/33613/PNG?image_size=480x480",
      xlogp: -2.0,
      tpsa: 133,
      h_bond_donors: 4,
      h_bond_acceptors: 6,
      rotatable_bonds: 4,
      complexity: 590,
      ro5_violations: 0,
      qed_weighted: 0.61,
      aromatic_rings: 1
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Amoxicillin (C16H19N3O5S) is a broad-spectrum beta-lactam aminopenicillin antibiotic with superior oral absorption relative to ampicillin. It complies with all Lipinski Rule of Five criteria and is listed as a core global essential medicine.",
      therapeutic_category: "Beta-Lactam Antibiotic (Aminopenicillin)",
      mechanism_of_action: "Binds penicillin-binding proteins (PBPs) to inhibit bacterial cell wall peptidoglycan cross-linking, leading to osmotic cell lysis.",
      key_highlights: [
        "Contains classic beta-lactam core ring system with sulfur heteroatom.",
        "Lipinski Rule of Five compliant (0 violations); QED score 0.61.",
        "Widely co-formulated with clavulanic acid to overcome beta-lactamase resistance.",
        "High global manufacturing volume in oral capsules, tablets, and suspensions."
      ],
      safety_overview: "Serious hypersensitivity/anaphylaxis risk in patients with penicillin allergy; C. difficile-associated diarrhea possible.",
      plain_explanation: "Amoxicillin is a widely prescribed penicillin-type antibiotic used to treat common bacterial ear, throat, lung, and skin infections.",
      confidence_score: 96
    },
    sources: {
      pubchem: { cid: 33613, formula: "C16H19N3O5S", molecular_weight: 365.4, iupac_name: "(2S,5R,6R)-6-[[(2R)-2-amino-2-(4-hydroxyphenyl)acetyl]amino]-3,3-dimethyl-7-oxo-4-thia-1-azabicyclo[3.2.0]heptane-2-carboxylic acid", smiles: "CC1([C@@H](N2[C@H](S1)[C@@H](C2=O)NC(=O)[C@@H](C3=CC=C(C=C3)O)N)C(=O)O)C", inchi_key: "LSQZJPLWGOSFHI-WDCZJNDASA-N", xlogp: -2.0, tpsa: 133, h_bond_donors: 4, h_bond_acceptors: 6, rotatable_bonds: 4, complexity: 590, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/33613" },
      chembl: { chembl_id: "CHEMBL1082", pref_name: "AMOXICILLIN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1974, oral: true, parenteral: true, topical: false, ro5_violations: 0, qed_weighted: 0.61, aromatic_rings: 1, psa: 132.96, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL1082/" },
      openfda: { brand_names: ["AMOXIL", "MOXATAG"], generic_names: ["AMOXICILLIN"], manufacturers: ["GlaxoSmithKline"], routes: ["ORAL"], pharm_class_epc: ["Penicillin-class Antibacterial"], indications: "Treatment of infections caused by susceptible bacterial strains including ENT, respiratory, skin, and H. pylori eradication.", warnings: "Serious and occasionally fatal hypersensitivity (anaphylactic) reactions have been reported." },
      clinicaltrials: { total_count: 1120, studies: [{ nct_id: "NCT00342524", title: "Short-Course vs Standard Amoxicillin in Community-Acquired Pneumonia", status: "COMPLETED", phases: ["PHASE4"], conditions: ["Pneumonia"], url: "https://clinicaltrials.gov/study/NCT00342524" }] },
      europepmc: { hit_count: 53100, articles: [{ pmid: "27266399", title: "Antimicrobial stewardship and beta-lactam optimization", journal: "Lancet Infect Dis", year: "2016", cited_by: 540, url: "https://europepmc.org/article/MED/27266399" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "approved",
    molecule: {
      query: "acetaminophen",
      name: "Acetaminophen",
      formula: "C8H9NO2",
      molecular_weight: 151.16,
      iupac_name: "N-(4-hydroxyphenyl)acetamide",
      smiles: "CC(=O)NC1=CC=C(C=C1)O",
      inchi_key: "RZVAJINKPMORJF-UHFFFAOYSA-N",
      cid: 1983,
      chembl_id: "CHEMBL112",
      max_phase: 4,
      first_approval: 1951,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/1983/PNG?image_size=480x480",
      xlogp: 0.5,
      tpsa: 49.3,
      h_bond_donors: 2,
      h_bond_acceptors: 2,
      rotatable_bonds: 1,
      complexity: 139,
      ro5_violations: 0,
      qed_weighted: 0.59,
      aromatic_rings: 1
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Acetaminophen (Paracetamol, C8H9NO2) is among the most widely used analgesic and antipyretic molecules globally. With low molecular weight (151.16 g/mol), minimal rotatable bonds, and zero RO5 violations, it offers favorable formulation versatility across oral, rectal, and IV products.",
      therapeutic_category: "Analgesic & Antipyretic (Anilide)",
      mechanism_of_action: "Acts predominantly within the central nervous system to inhibit prostaglandin synthesis and modulate descending serotonergic pain pathways.",
      key_highlights: [
        "Very simple, stable chemical scaffold (complexity 139; 1 rotatable bond).",
        "Compliant with Lipinski Rule of Five (0 violations).",
        "Gentle gastric profile compared with classic NSAIDs.",
        "Available worldwide as both Paracetamol and Acetaminophen."
      ],
      safety_overview: "Strict maximum daily dose limits apply to prevent severe hepatotoxicity (acute liver injury) in overdose or combined products.",
      plain_explanation: "Acetaminophen (also known as Paracetamol) is a go-to medicine for fever and mild-to-moderate pain that is easier on the stomach than NSAIDs.",
      confidence_score: 96
    },
    sources: {
      pubchem: { cid: 1983, formula: "C8H9NO2", molecular_weight: 151.16, iupac_name: "N-(4-hydroxyphenyl)acetamide", smiles: "CC(=O)NC1=CC=C(C=C1)O", inchi_key: "RZVAJINKPMORJF-UHFFFAOYSA-N", xlogp: 0.5, tpsa: 49.3, h_bond_donors: 2, h_bond_acceptors: 2, rotatable_bonds: 1, complexity: 139, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/1983" },
      chembl: { chembl_id: "CHEMBL112", pref_name: "ACETAMINOPHEN", molecule_type: "Small molecule", max_phase: 4, first_approval: 1951, oral: true, parenteral: true, topical: false, ro5_violations: 0, qed_weighted: 0.59, aromatic_rings: 1, psa: 49.33, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL112/" },
      openfda: { brand_names: ["TYLENOL", "OFIRMEV"], generic_names: ["ACETAMINOPHEN"], manufacturers: ["Kenvue / Johnson & Johnson"], routes: ["ORAL", "INTRAVENOUS"], pharm_class_epc: ["Analgesic", "Antipyretic"], indications: "Temporary relief of minor aches and pains and reduction of fever.", warnings: "Boxed Warning (IV/Oral Labeling): Hepatotoxicity risk when exceeding 4,000 mg in 24 hours." },
      clinicaltrials: { total_count: 1950, studies: [{ nct_id: "NCT01969448", title: "Intravenous Acetaminophen for Postoperative Pain Management", status: "COMPLETED", phases: ["PHASE3"], conditions: ["Postoperative Pain"], url: "https://clinicaltrials.gov/study/NCT01969448" }] },
      europepmc: { hit_count: 74200, articles: [{ pmid: "25824056", title: "Efficacy and safety of paracetamol for spinal pain and osteoarthritis", journal: "BMJ", year: "2015", cited_by: 960, url: "https://europepmc.org/article/MED/25824056" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "bioactive",
    molecule: {
      query: "caffeine",
      name: "Caffeine",
      formula: "C8H10N4O2",
      molecular_weight: 194.19,
      iupac_name: "1,3,7-trimethylpurine-2,6-dione",
      smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
      inchi_key: "RYYVLZVUVIJVGH-UHFFFAOYSA-N",
      cid: 2519,
      chembl_id: "CHEMBL113",
      max_phase: 4,
      first_approval: 1999,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2519/PNG?image_size=480x480",
      xlogp: -0.1,
      tpsa: 58.4,
      h_bond_donors: 0,
      h_bond_acceptors: 3,
      rotatable_bonds: 0,
      complexity: 293,
      ro5_violations: 0,
      qed_weighted: 0.54,
      aromatic_rings: 2
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Caffeine (C8H10N4O2) is a naturally occurring methylxanthine alkaloid that acts as a CNS stimulant and adenosine receptor antagonist. Rigid bicyclic geometry (0 rotatable bonds) enables rapid blood-brain barrier penetration and clinical use in neonatal apnea and analgesic combinations.",
      therapeutic_category: "Methylxanthine Alkaloid · CNS Stimulant",
      mechanism_of_action: "Competitively antagonizes adenosine A1 and A2A receptors, promoting alertness and reducing perceived fatigue.",
      key_highlights: [
        "Natural bioactive alkaloid with 0 rotatable bonds and high CNS permeability.",
        "Lipinski Rule of Five compliant (0 violations); MW 194.19 g/mol.",
        "Clinical prescription use as caffeine citrate for apnea of prematurity.",
        "Widely studied in nutraceutical, sports science, and neuropharmacology domains."
      ],
      safety_overview: "High doses may cause tachycardia, insomnia, anxiety, or GI upset; monitor carefully in pediatric and cardiovascular settings.",
      plain_explanation: "Caffeine is a natural plant stimulant found in coffee and tea that keeps the brain alert and is also used in targeted medicines like migraine tablets.",
      confidence_score: 94
    },
    sources: {
      pubchem: { cid: 2519, formula: "C8H10N4O2", molecular_weight: 194.19, iupac_name: "1,3,7-trimethylpurine-2,6-dione", smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C", inchi_key: "RYYVLZVUVIJVGH-UHFFFAOYSA-N", xlogp: -0.1, tpsa: 58.4, h_bond_donors: 0, h_bond_acceptors: 3, rotatable_bonds: 0, complexity: 293, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/2519" },
      chembl: { chembl_id: "CHEMBL113", pref_name: "CAFFEINE", molecule_type: "Small molecule", max_phase: 4, first_approval: 1999, oral: true, parenteral: true, topical: false, ro5_violations: 0, qed_weighted: 0.54, aromatic_rings: 2, psa: 61.82, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL113/" },
      openfda: { brand_names: ["CAFCIT"], generic_names: ["CAFFEINE CITRATE"], manufacturers: ["Chiesi USA"], routes: ["INTRAVENOUS", "ORAL"], pharm_class_epc: ["Methylxanthine"], indications: "Short-term treatment of apnea of prematurity in infants; adjuvant in OTC analgesic formulations.", warnings: "Monitor serum caffeine concentrations and observe for signs of necrotizing enterocolitis in preterm infants." },
      clinicaltrials: { total_count: 980, studies: [{ nct_id: "NCT00182312", title: "Caffeine for Apnea of Prematurity (CAP) Trial", status: "COMPLETED", phases: ["PHASE3"], conditions: ["Apnea of Prematurity"], url: "https://clinicaltrials.gov/study/NCT00182312" }] },
      europepmc: { hit_count: 88000, articles: [{ pmid: "16707748", title: "Caffeine therapy for apnea of prematurity", journal: "N Engl J Med", year: "2006", cited_by: 1350, url: "https://europepmc.org/article/MED/16707748" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "ok", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 5, total_latency_ms: 0 }
  },
  {
    ok: true,
    is_snapshot: true,
    category_tag: "bioactive",
    molecule: {
      query: "kaempferol",
      name: "Kaempferol",
      formula: "C15H10O6",
      molecular_weight: 286.24,
      iupac_name: "3,5,7-trihydroxy-2-(4-hydroxyphenyl)chromen-4-one",
      smiles: "C1=CC(=CC=C1C2=C(C(=O)C3=C(C=C(C=C3O2)O)O)O)O",
      inchi_key: "IYRMWMYZSQPJKC-UHFFFAOYSA-N",
      cid: 5280863,
      chembl_id: "CHEMBL150",
      max_phase: 2,
      first_approval: null,
      molecule_type: "Small molecule",
      structure_image_url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/5280863/PNG?image_size=480x480",
      xlogp: 1.9,
      tpsa: 111,
      h_bond_donors: 4,
      h_bond_acceptors: 6,
      rotatable_bonds: 1,
      complexity: 382,
      ro5_violations: 0,
      qed_weighted: 0.55,
      aromatic_rings: 3
    },
    ai_enrichment: {
      provider: "Demo Snapshot · Click 'Refresh Live' for 5-API Fetch",
      model: "snapshot-v1",
      used_live_llm: false,
      executive_summary: "Kaempferol (C15H10O6) is a natural dietary flavonol polyphenol found in tea, broccoli, kale, and spinach. Actively investigated in antioxidant, anti-inflammatory, and oncology research with zero Lipinski Rule of Five violations and a balanced tri-aromatic scaffold.",
      therapeutic_category: "Natural Flavonoid · Antioxidant Research Compound",
      mechanism_of_action: "Scavenges reactive oxygen species and modulates multiple cellular signaling cascades including NF-κB, MAPK, and PI3K/Akt pathways.",
      key_highlights: [
        "Natural polyphenol flavonoid compliant with Lipinski Rule of Five (0 violations).",
        "Investigational / nutraceutical status (no FDA drug approval label yet).",
        "Rich academic literature coverage across Europe PMC (>18,000 citations/papers).",
        "Demonstrates how the 5-API pipeline gracefully handles non-FDA research molecules."
      ],
      safety_overview: "No approved FDA drug monograph exists; dietary intake is generally recognized as safe, while concentrated extracts require further clinical safety profiling.",
      plain_explanation: "Kaempferol is a plant-derived antioxidant compound studied by researchers for its potential anti-inflammatory and cell-protective properties.",
      confidence_score: 84
    },
    sources: {
      pubchem: { cid: 5280863, formula: "C15H10O6", molecular_weight: 286.24, iupac_name: "3,5,7-trihydroxy-2-(4-hydroxyphenyl)chromen-4-one", smiles: "C1=CC(=CC=C1C2=C(C(=O)C3=C(C=C(C=C3O2)O)O)O)O", inchi_key: "IYRMWMYZSQPJKC-UHFFFAOYSA-N", xlogp: 1.9, tpsa: 111, h_bond_donors: 4, h_bond_acceptors: 6, rotatable_bonds: 1, complexity: 382, charge: 0, record_url: "https://pubchem.ncbi.nlm.nih.gov/compound/5280863" },
      chembl: { chembl_id: "CHEMBL150", pref_name: "KAEMPFEROL", molecule_type: "Small molecule", max_phase: 2, first_approval: null, oral: false, parenteral: false, topical: false, ro5_violations: 0, qed_weighted: 0.55, aromatic_rings: 3, psa: 111.13, record_url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL150/" },
      openfda: { brand_names: [], generic_names: [], manufacturers: [], routes: [], pharm_class_epc: [], indications: null, warnings: null },
      clinicaltrials: { total_count: 18, studies: [{ nct_id: "NCT04218825", title: "Pharmacokinetics of Dietary Flavonol Kaempferol", status: "COMPLETED", phases: ["EARLY_PHASE1"], conditions: ["Metabolic Health"], url: "https://clinicaltrials.gov/study/NCT04218825" }] },
      europepmc: { hit_count: 18400, articles: [{ pmid: "23855956", title: "A review of the dietary flavonoid kaempferol on human health and cancer chemoprevention", journal: "Food Chem", year: "2013", cited_by: 980, url: "https://europepmc.org/article/MED/23855956" }] }
    },
    sources_status: [
      { id: "pubchem", label: "PubChem", region: "USA · NCBI/NIH", status: "ok", latency_ms: 0 },
      { id: "chembl", label: "ChEMBL", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 },
      { id: "openfda", label: "openFDA", region: "USA · U.S. FDA", status: "empty", latency_ms: 0 },
      { id: "clinicaltrials", label: "ClinicalTrials.gov", region: "USA · NLM/NIH", status: "ok", latency_ms: 0 },
      { id: "europepmc", label: "Europe PMC", region: "Europe · EMBL-EBI", status: "ok", latency_ms: 0 }
    ],
    meta: { engine: "demo-snapshot", active_sources_count: 4, total_latency_ms: 0 }
  }
];
