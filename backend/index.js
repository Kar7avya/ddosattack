// const express = require("express");
// const cors = require("cors");
// const fs = require("fs");
// const path = require("path");
// const csv = require("csv-parser");
// const { spawn } = require('child_process');

// const app = express();
// app.use(cors());
// app.use(express.json());

// let recent = [];
// let summary = {
//     totalEmitted: 0,
//     predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
//     actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
// };
// let fullDataset = [];
// let modelMetrics = {};

// // Load dataset on startup
// const DATAFILE = path.join(__dirname, "ddosdataset.csv");
// fs.createReadStream(DATAFILE)
//     .pipe(csv())
//     .on("data", (data) => fullDataset.push(data))
//     .on("end", () => console.log(`Loaded ${fullDataset.length} rows from ddosdataset.csv`));

// // Function to run Python training script on startup and load metrics
// const trainAndLoadModels = () => {
//     return new Promise((resolve, reject) => {
//         const pyProcess = spawn('python3', [path.join(__dirname, 'train_models.py')]);

//         pyProcess.stdout.on('data', (data) => {
//             console.log(`Python stdout: ${data}`);
//         });

//         pyProcess.stderr.on('data', (data) => {
//             console.error(`Python stderr: ${data}`);
//         });

//         pyProcess.on('close', (code) => {
//             if (code === 0) {
//                 console.log("Model training script finished successfully.");
//                 try {
//                     const metricsFile = path.join(__dirname, 'model_metrics.json');
//                     if (fs.existsSync(metricsFile)) {
//                         const data = fs.readFileSync(metricsFile, 'utf8');
//                         modelMetrics = JSON.parse(data);
//                         console.log("Model metrics loaded successfully.");
//                     } else {
//                         console.warn("model_metrics.json not found. Run 'python3 train_models.py' manually if needed.");
//                     }
//                     resolve();
//                 } catch (err) {
//                     console.error("Failed to load model metrics:", err);
//                     reject(err);
//                 }
//             } else {
//                 reject(`Model training script exited with code ${code}`);
//             }
//         });
//     });
// };

// // Function to run Python prediction script
// const getPrediction = (flowData) => {
//     return new Promise((resolve, reject) => {
//         const pyProcess = spawn('python3', [path.join(__dirname, 'predict.py')]);
//         const inputData = JSON.stringify(flowData);

//         let data = '';
//         pyProcess.stdout.on('data', (chunk) => {
//             data += chunk.toString();
//         });

//         pyProcess.stderr.on('data', (err) => {
//             console.error('Python Error:', err.toString());
//             reject(err.toString());
//         });

//         pyProcess.on('close', (code) => {
//             if (code !== 0) {
//                 return reject(`Python script exited with code ${code}`);
//             }
//             try {
//                 const result = JSON.parse(data);
//                 if (result.error) {
//                     reject(result.error);
//                 } else {
//                     resolve(result.predicted_labels);
//                 }
//             } catch (e) {
//                 reject('Failed to parse Python output');
//             }
//         });
        
//         pyProcess.stdin.write(inputData);
//         pyProcess.stdin.end();
//     });
// };

// // Health check
// app.get("/health", (req, res) => res.json({ status: "ok", total_rows: fullDataset.length }));

// // Summary
// app.get("/summary", (req, res) => res.json(summary));

// // Recent flows with network features
// app.get("/recent", (req, res) => {
//     const n = parseInt(req.query.n) || 30;
//     res.json(recent.slice(-n).reverse());
// });

// // Metrics with model performance comparison
// app.get("/metrics", (req, res) => {
//     const total = summary.totalEmitted || 1;
//     const correctPredictions = recent.filter(r => 
//         r.predicted_label?.toLowerCase() === r.label?.toLowerCase()
//     ).length;
    
//     const currentAccuracy = recent.length > 0 ? (correctPredictions / recent.length) : 0;
    
//     const metrics = {
//         totalFlows: summary.totalEmitted,
//         predicted: summary.predicted,
//         predictedPercent: {
//             BENIGN: ((summary.predicted.BENIGN / total) * 100).toFixed(2),
//             DDoS: ((summary.predicted.DDoS / total) * 100).toFixed(2),
//             unknown: ((summary.predicted.unknown / total) * 100).toFixed(2)
//         },
//         actual: summary.actual,
//         random_forest: {
//             live_accuracy: currentAccuracy.toFixed(3),
//             accuracy: modelMetrics.random_forest?.accuracy?.toFixed(3) || "N/A",
//             precision: modelMetrics.random_forest?.precision?.toFixed(3) || "N/A",
//             recall: modelMetrics.random_forest?.recall?.toFixed(3) || "N/A",
//             f1_score: modelMetrics.random_forest?.f1_score?.toFixed(3) || "N/A"
//         },
//         svm: {
//             accuracy: modelMetrics.svm?.accuracy?.toFixed(3) || "N/A",
//             precision: modelMetrics.svm?.precision?.toFixed(3) || "N/A",
//             recall: modelMetrics.svm?.recall?.toFixed(3) || "N/A",
//             f1_score: modelMetrics.svm?.f1_score?.toFixed(3) || "N/A"
//         }
//     };
//     res.json(metrics);
// });

// // New endpoint to provide model training info and metrics for comparison chart
// app.get("/model_comparison", (req, res) => {
//     const comparison = {
//         models: ["Random Forest", "SVM"],
//         metrics: {
//             accuracy: [modelMetrics.random_forest?.accuracy?.toFixed(3) || "0.000", modelMetrics.svm?.accuracy?.toFixed(3) || "0.000"],
//             precision: [modelMetrics.random_forest?.precision?.toFixed(3) || "0.000", modelMetrics.svm?.precision?.toFixed(3) || "0.000"],
//             recall: [modelMetrics.random_forest?.recall?.toFixed(3) || "0.000", modelMetrics.svm?.recall?.toFixed(3) || "0.000"],
//             f1_score: [modelMetrics.random_forest?.f1_score?.toFixed(3) || "0.000", modelMetrics.svm?.f1_score?.toFixed(3) || "0.000"]
//         },
//         training_info: modelMetrics.training_info || { dataset_size: "N/A", features_used: [], test_size: "N/A" }
//     };
//     res.json(comparison);
// });

// // Reset endpoint
// app.post("/reset", (req, res) => {
//     recent = [];
//     summary = {
//         totalEmitted: 0,
//         predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
//         actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
//     };
//     res.json({ status: "reset" });
// });

// // Simulate endpoint — generates realistic network flow data
// app.post("/simulate", async (req, res) => {
//     const numFlows = 10;
//     const simulatedFlows = [];

//     const featureNames = [
//         'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
//         'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
//         'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
//     ];

//     for (let i = 0; i < numFlows; i++) {
//         const isDDoS = Math.random() > 0.6;
//         const flow = {
//             id: summary.totalEmitted + i + 1,
//             'Flow Duration': isDDoS ? Math.floor(Math.random() * 25000) + 5000 : Math.floor(Math.random() * 5000) + 1000,
//             'Total Fwd Packets': isDDoS ? Math.floor(Math.random() * 1500) + 500 : Math.floor(Math.random() * 100) + 10,
//             'Total Backward Packets': isDDoS ? Math.floor(Math.random() * 1600) + 450 : Math.floor(Math.random() * 50) + 12,
//             'Packet Length Variance': isDDoS ? Math.floor(Math.random() * 600) + 200 : Math.floor(Math.random() * 150) + 40,
//             'Flow IAT Mean': isDDoS ? parseFloat((Math.random() * 0.5 + 0.2).toFixed(2)) : parseFloat((Math.random() * 0.05).toFixed(2)),
//             'Fwd Header Length': 0, 'Bwd Header Length': 0, 'Flow Bytes/s': 0, 'Flow Packets/s': 0, 'Idle Mean': 0,
//             'Label': isDDoS ? "DDoS" : "BENIGN",
//             'emitted_at': new Date().toISOString()
//         };
//         simulatedFlows.push(flow);
//     }

//     try {
//         const pythonInput = { flows: simulatedFlows };
//         const predictedLabels = await getPrediction(pythonInput);

//         simulatedFlows.forEach((flow, i) => {
//             flow.predicted_label = predictedLabels[i];
//         });
//     } catch (err) {
//         console.error("Prediction failed, falling back to random prediction.");
//         simulatedFlows.forEach(flow => {
//             flow.predicted_label = Math.random() > 0.5 ? 'DDoS' : 'BENIGN';
//         });
//     }

//     recent.push(...simulatedFlows);
//     if (recent.length > 100) {
//         recent = recent.slice(-100);
//     }

//     summary.totalEmitted += numFlows;
//     simulatedFlows.forEach(flow => {
//         const p = flow.predicted_label;
//         const a = flow.Label;
//         if (summary.predicted[p] !== undefined) summary.predicted[p] += 1;
//         else summary.predicted.unknown = (summary.predicted.unknown || 0) + 1;
//         if (summary.actual[a] !== undefined) summary.actual[a] += 1;
//         else summary.actual.unknown = (summary.actual.unknown || 0) + 1;
//     });

//     res.json(simulatedFlows);
// });

// // Simulate DDoS attack
// app.post("/simulate_ddos", async (req, res) => {
//     const totalRequests = 15;
//     const results = [];
//     try {
//         for (let i = 0; i < totalRequests; i++) {
//             await new Promise(resolve => setTimeout(resolve, 100));
//             const response = await fetch("http://localhost:5000/simulate", { method: "POST" });
//             results.push({ batch: i + 1, status: response.status, flows: (await response.json()).length });
//         }
//         res.json({ status: "DDoS simulation completed", totalBatches: totalRequests, results });
//     } catch (err) {
//         res.status(500).json({ status: "Simulation failed", error: err.message });
//     }
// });

// // Get network flow statistics
// app.get("/flow_stats", (req, res) => {
//     if (recent.length === 0) {
//         return res.json({ averageFlowDuration: 0, averageFwdPackets: 0, averageBackwardPackets: 0, averagePacketVariance: 0, averageIATMean: 0, totalFlows: 0 });
//     }
//     const stats = recent.reduce((acc, flow) => {
//         acc.totalDuration += parseFloat(flow['Flow Duration']) || 0;
//         acc.totalFwdPackets += parseInt(flow['Total Fwd Packets']) || 0;
//         acc.totalBackwardPackets += parseInt(flow['Total Backward Packets']) || 0;
//         acc.totalPacketVariance += parseFloat(flow['Packet Length Variance']) || 0;
//         acc.totalIATMean += parseFloat(flow['Flow IAT Mean']) || 0;
//         return acc;
//     }, { totalDuration: 0, totalFwdPackets: 0, totalBackwardPackets: 0, totalPacketVariance: 0, totalIATMean: 0 });
//     const count = recent.length;
//     res.json({
//         averageFlowDuration: Math.round(stats.totalDuration / count),
//         averageFwdPackets: Math.round(stats.totalFwdPackets / count),
//         averageBackwardPackets: Math.round(stats.totalBackwardPackets / count),
//         averagePacketVariance: Math.round(stats.totalPacketVariance / count),
//         averageIATMean: (stats.totalIATMean / count).toFixed(2),
//         totalFlows: count
//     });
// });

// // Start server
// const PORT = process.env.PORT || 5000;
// app.listen(PORT, async () => {
//     console.log(`Backend running on http://localhost:${PORT}`);
//     try {
//         await trainAndLoadModels();
//         console.log("Backend is ready and models are loaded.");
//     } catch (error) {
//         console.error("Initialization failed:", error);
//         console.log("Backend started in degraded mode (random predictions).");
//     }
// });

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const { spawn } = require('child_process');

const app = express();
app.use(cors());
app.use(express.json());

let recent = [];
let summary = {
    totalEmitted: 0,
    predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
    actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
};
let fullDataset = [];
let modelMetrics = {};

// Load dataset on startup
const DATAFILE = path.join(__dirname, "ddosdataset.csv");
fs.createReadStream(DATAFILE)
    .pipe(csv())
    .on("data", (data) => fullDataset.push(data))
    .on("end", () => console.log(`Loaded ${fullDataset.length} rows from ddosdataset.csv`));

// Function to run Python training script on startup and load metrics
const trainAndLoadModels = () => {
    return new Promise((resolve, reject) => {
        // Change 'python3' to 'python'
        const pyProcess = spawn('python', [path.join(__dirname, 'train_models.py')]);

        pyProcess.stdout.on('data', (data) => {
            console.log(`Python stdout: ${data}`);
        });

        pyProcess.stderr.on('data', (data) => {
            console.error(`Python stderr: ${data}`);
        });

        pyProcess.on('close', (code) => {
            if (code === 0) {
                console.log("Model training script finished successfully.");
                try {
                    const metricsFile = path.join(__dirname, 'model_metrics.json');
                    if (fs.existsSync(metricsFile)) {
                        const data = fs.readFileSync(metricsFile, 'utf8');
                        modelMetrics = JSON.parse(data);
                        console.log("Model metrics loaded successfully.");
                    } else {
                        console.warn("model_metrics.json not found. Run 'python3 train_models.py' manually if needed.");
                    }
                    resolve();
                } catch (err) {
                    console.error("Failed to load model metrics:", err);
                    reject(err);
                }
            } else {
                reject(`Model training script exited with code ${code}`);
            }
        });
        pyProcess.on('error', (err) => {
            console.error("Failed to start Python process:", err);
            reject(err);
        });
    });
};

// Function to run Python prediction script
const getPrediction = (flowData) => {
    return new Promise((resolve, reject) => {
        // Change 'python3' to 'python'
        const pyProcess = spawn('python', [path.join(__dirname, 'predict.py')]);
        const inputData = JSON.stringify(flowData);

        let data = '';
        pyProcess.stdout.on('data', (chunk) => {
            data += chunk.toString();
        });

        pyProcess.stderr.on('data', (err) => {
            console.error('Python Error:', err.toString());
            reject(err.toString());
        });

        pyProcess.on('close', (code) => {
            if (code !== 0) {
                return reject(`Python script exited with code ${code}`);
            }
            try {
                const result = JSON.parse(data);
                if (result.error) {
                    reject(result.error);
                } else {
                    resolve(result.predicted_labels);
                }
            } catch (e) {
                reject('Failed to parse Python output');
            }
        });
        pyProcess.stdin.write(inputData);
        pyProcess.stdin.end();
    });
};

// Health check
app.get("/health", (req, res) => res.json({ status: "ok", total_rows: fullDataset.length }));

// Summary
app.get("/summary", (req, res) => res.json(summary));

// Recent flows with network features
app.get("/recent", (req, res) => {
    const n = parseInt(req.query.n) || 30;
    res.json(recent.slice(-n).reverse());
});

// Metrics with model performance comparison
app.get("/metrics", (req, res) => {
    const total = summary.totalEmitted || 1;
    const correctPredictions = recent.filter(r => 
        r.predicted_label?.toLowerCase() === r.label?.toLowerCase()
    ).length;
    
    const currentAccuracy = recent.length > 0 ? (correctPredictions / recent.length) : 0;
    
    const metrics = {
        totalFlows: summary.totalEmitted,
        predicted: summary.predicted,
        predictedPercent: {
            BENIGN: ((summary.predicted.BENIGN / total) * 100).toFixed(2),
            DDoS: ((summary.predicted.DDoS / total) * 100).toFixed(2),
            unknown: ((summary.predicted.unknown / total) * 100).toFixed(2)
        },
        random_forest: {
            live_accuracy: currentAccuracy.toFixed(3),
            accuracy: modelMetrics.random_forest?.accuracy,
            precision: modelMetrics.random_forest?.precision,
            recall: modelMetrics.random_forest?.recall,
            f1_score: modelMetrics.random_forest?.f1_score
        },
        svm: {
            accuracy: modelMetrics.svm?.accuracy,
            precision: modelMetrics.svm?.precision,
            recall: modelMetrics.svm?.recall,
            f1_score: modelMetrics.svm?.f1_score
        }
    };
    res.json(metrics);
});

// Corrected endpoint to provide model training info and metrics for comparison chart
app.get("/model_comparison", (req, res) => {
    const comparison = {
        models: ["Random Forest", "SVM"],
        metrics: {
            accuracy: [parseFloat(modelMetrics.random_forest?.accuracy) ?? 0, parseFloat(modelMetrics.svm?.accuracy) ?? 0],
            precision: [parseFloat(modelMetrics.random_forest?.precision) ?? 0, parseFloat(modelMetrics.svm?.precision) ?? 0],
            recall: [parseFloat(modelMetrics.random_forest?.recall) ?? 0, parseFloat(modelMetrics.svm?.recall) ?? 0],
            f1_score: [parseFloat(modelMetrics.random_forest?.f1_score) ?? 0, parseFloat(modelMetrics.svm?.f1_score) ?? 0]
        },
        training_info: modelMetrics.training_info || { dataset_size: "N/A", features_used: [], test_size: "N/A" }
    };
    res.json(comparison);
});

// Reset endpoint
app.post("/reset", (req, res) => {
    recent = [];
    summary = {
        totalEmitted: 0,
        predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
        actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
    };
    res.json({ status: "reset" });
});

// Simulate endpoint — generates realistic network flow data
app.post("/simulate", async (req, res) => {
    const numFlows = 10;
    const simulatedFlows = [];

    const featureNames = [
        'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
        'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
        'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
    ];

    for (let i = 0; i < numFlows; i++) {
        const isDDoS = Math.random() > 0.6;
        const flow = {
            id: summary.totalEmitted + i + 1,
            'Flow Duration': isDDoS ? Math.floor(Math.random() * 25000) + 5000 : Math.floor(Math.random() * 5000) + 1000,
            'Total Fwd Packets': isDDoS ? Math.floor(Math.random() * 1500) + 500 : Math.floor(Math.random() * 100) + 10,
            'Total Backward Packets': isDDoS ? Math.floor(Math.random() * 1600) + 450 : Math.floor(Math.random() * 50) + 12,
            'Packet Length Variance': isDDoS ? Math.floor(Math.random() * 600) + 200 : Math.floor(Math.random() * 150) + 40,
            'Flow IAT Mean': isDDoS ? parseFloat((Math.random() * 0.5 + 0.2).toFixed(2)) : parseFloat((Math.random() * 0.05).toFixed(2)),
            'Fwd Header Length': 0, 'Bwd Header Length': 0, 'Flow Bytes/s': 0, 'Flow Packets/s': 0, 'Idle Mean': 0,
            'Label': isDDoS ? "DDoS" : "BENIGN",
            'emitted_at': new Date().toISOString()
        };
        simulatedFlows.push(flow);
    }

    try {
        const pythonInput = { flows: simulatedFlows };
        const predictedLabels = await getPrediction(pythonInput);

        simulatedFlows.forEach((flow, i) => {
            flow.predicted_label = predictedLabels[i];
        });
    } catch (err) {
        console.error("Prediction failed, falling back to random prediction.");
        simulatedFlows.forEach(flow => {
            flow.predicted_label = Math.random() > 0.5 ? 'DDoS' : 'BENIGN';
        });
    }

    recent.push(...simulatedFlows);
    if (recent.length > 100) {
        recent = recent.slice(-100);
    }

    summary.totalEmitted += numFlows;
    simulatedFlows.forEach(flow => {
        const p = flow.predicted_label;
        const a = flow.Label;
        if (summary.predicted[p] !== undefined) summary.predicted[p] += 1;
        else summary.predicted.unknown = (summary.predicted.unknown || 0) + 1;
        if (summary.actual[a] !== undefined) summary.actual[a] += 1;
        else summary.actual.unknown = (summary.actual.unknown || 0) + 1;
    });

    res.json(simulatedFlows);
});

// Simulate DDoS attack
app.post("/simulate_ddos", async (req, res) => {
    const totalRequests = 15;
    const results = [];
    try {
        for (let i = 0; i < totalRequests; i++) {
            await new Promise(resolve => setTimeout(resolve, 100));
            const response = await fetch("http://localhost:5000/simulate", { method: "POST" });
            results.push({ batch: i + 1, status: response.status, flows: (await response.json()).length });
        }
        res.json({ status: "DDoS simulation completed", totalBatches: totalRequests, results });
    } catch (err) {
        res.status(500).json({ status: "Simulation failed", error: err.message });
    }
});

// Get network flow statistics
app.get("/flow_stats", (req, res) => {
    if (recent.length === 0) {
        return res.json({ averageFlowDuration: 0, averageFwdPackets: 0, averageBackwardPackets: 0, averagePacketVariance: 0, averageIATMean: 0, totalFlows: 0 });
    }
    const stats = recent.reduce((acc, flow) => {
        acc.totalDuration += parseFloat(flow['Flow Duration']) || 0;
        acc.totalFwdPackets += parseInt(flow['Total Fwd Packets']) || 0;
        acc.totalBackwardPackets += parseInt(flow['Total Backward Packets']) || 0;
        acc.totalPacketVariance += parseFloat(flow['Packet Length Variance']) || 0;
        acc.totalIATMean += parseFloat(flow['Flow IAT Mean']) || 0;
        return acc;
    }, { totalDuration: 0, totalFwdPackets: 0, totalBackwardPackets: 0, totalPacketVariance: 0, totalIATMean: 0 });
    const count = recent.length;
    res.json({
        averageFlowDuration: Math.round(stats.totalDuration / count),
        averageFwdPackets: Math.round(stats.totalFwdPackets / count),
        averageBackwardPackets: Math.round(stats.totalBackwardPackets / count),
        averagePacketVariance: Math.round(stats.totalPacketVariance / count),
        averageIATMean: (stats.totalIATMean / count).toFixed(2),
        totalFlows: count
    });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
    console.log(`Backend running on http://localhost:${PORT}`);
    try {
        await trainAndLoadModels();
        console.log("Backend is ready and models are loaded.");
    } catch (error) {
        console.error("Initialization failed:", error);
        console.log("Backend started in degraded mode (random predictions).");
    }
});