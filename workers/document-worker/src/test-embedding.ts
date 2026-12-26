
import "dotenv/config";
import {
  generateEmbedding,
  generateEmbeddings,
} from "./Processing/embedding.js";

async function main() {
  console.log("=== TEST CLOUDFLARE BGE-M3 ===");

  const result = await generateEmbedding(
    "La MUPOCAM accompagne ses mutualistes.",
  );

  console.log("Test simple réussi :", result.embedding.length === 1024);
  console.log("Modèle :", result.model);
  console.log("Dimensions :", result.embedding.length);

  const batchResults = await generateEmbeddings([
    "La mutuelle propose des prêts aux membres.",
    "Les cotisations financent les activités de solidarité.",
  ]);

  console.log("\nTest par lots réussi :", batchResults.length === 2);
  console.log("Nombre d'embeddings :", batchResults.length);
  console.log(
    "Dimensions :",
    batchResults.map((item) => item.embedding.length),
  );
}

main().catch((error) => {
  console.error("Échec du test :", error.message);
  process.exitCode = 1;
});
