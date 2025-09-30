import React, { useEffect, useState, useRef } from "react";
import { Pie, Bar, Line } from "react-chartjs-2";
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement
} from "chart.js";

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement
);

const BASE_URL = "http://localhost:5000";

function App() {
    const [recent, setRecent] = useState([]);
    const [summary, setSummary] = useState({
        totalEmitted: 0,
        predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
        actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
    });
    const [metrics, setMetrics] = useState({});
    const [modelComparison, setModelComparison] = useState({});
    const [historyTimeline, setHistoryTimeline] = useState({ labels: [], benign: [], ddos: [] });
    const [flowStats, setFlowStats] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [simulating, setSimulating] = useState(false);
    const pollingRef = useRef(null);

    const fetchData = async (endpoint, setter) => {
        try {
            const res = await fetch(`${BASE_URL}/${endpoint}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            setter && setter(data);
            return data;
        } catch (err) {
            console.error(`Error fetching ${endpoint}:`, err);
            setError(`Failed to fetch ${endpoint}`);
            return null;
        }
    };

    const updateTimeline = (data) => {
        if (!data) return;
        const labels = data.map(d => new Date(d.emitted_at || Date.now()).toLocaleTimeString()).reverse();
        const benign = data.map(d => (d.predicted_label?.toLowerCase() === "benign" ? 1 : 0)).reverse();
        const ddos = data.map(d => (d.predicted_label?.toLowerCase() === "ddos" ? 1 : 0)).reverse();
        setHistoryTimeline({ labels, benign, ddos });
    };

    const pollData = async () => {
        const recentData = await fetchData("recent?n=30", setRecent);
        if (recentData) updateTimeline(recentData);
        await fetchData("summary", setSummary);
        await fetchData("metrics", setMetrics);
        await fetchData("model_comparison", setModelComparison);
        await fetchData("flow_stats", setFlowStats);
    };

    const handleReset = async () => {
        try {
            await fetch(`${BASE_URL}/reset`, { method: "POST" });
            setRecent([]);
            setSummary({
                totalEmitted: 0,
                predicted: { BENIGN: 0, DDoS: 0, unknown: 0 },
                actual: { BENIGN: 0, DDoS: 0, unknown: 0 }
            });
            setMetrics({});
            setModelComparison({});
            setHistoryTimeline({ labels: [], benign: [], ddos: [] });
            setFlowStats({});
            setError(null);
        } catch (err) {
            console.error(err);
            setError("Reset failed");
        }
    };

    const handleSimulate = async () => {
        try {
            setSimulating(true);
            setError(null);
            const res = await fetch(`${BASE_URL}/simulate_ddos`, { method: "POST" });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            await res.json();
            await pollData();
            setSimulating(false);
        } catch (err) {
            console.error("Simulation failed:", err);
            setError("Simulation failed");
            setSimulating(false);
        }
    };

    useEffect(() => {
        const init = async () => {
            setLoading(true);
            await pollData();
            setLoading(false);
        };
        init();
        pollingRef.current = setInterval(pollData, 3000);
        return () => clearInterval(pollingRef.current);
    }, []);

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center vh-100 bg-dark">
                <div className="text-center">
                    <div className="spinner-border text-primary mb-3" role="status" style={{ width: '3rem', height: '3rem' }}>
                        <span className="visually-hidden">Loading...</span>
                    </div>
                    <h4 className="text-light">Loading Network Flow Dashboard...</h4>
                    <p className="text-muted">Initializing ML models and data streams</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-dark min-vh-100 d-flex align-items-center">
                <div className="container">
                    <div className="alert alert-danger text-center" role="alert">
                        <i className="fas fa-exclamation-triangle fa-2x mb-3"></i>
                        <h4 className="alert-heading">Dashboard Error</h4>
                        <p className="mb-0">{error}</p>
                        <hr />
                        <p className="mb-0">Please check your backend server connection.</p>
                    </div>
                </div>
            </div>
        );
    }

    // Enhanced chart configurations
    const pieData = {
        labels: ["BENIGN", "DDoS", "Unknown"],
        datasets: [{
            data: [summary.predicted.BENIGN, summary.predicted.DDoS, summary.predicted.unknown],
            backgroundColor: ["#28a745", "#dc3545", "#6c757d"],
            borderColor: ["#1e7e34", "#bd2130", "#495057"],
            borderWidth: 2,
            hoverOffset: 10
        }]
    };

    // FIX START: This is the most likely culprit. Re-implementing the data access
    const modelComparisonData = {
        labels: ["Accuracy", "Precision", "Recall", "F1-Score"],
        datasets: [
            {
                label: "Random Forest",
                data: modelComparison.metrics ? [
                    parseFloat(modelComparison.metrics.accuracy[0]) || 0,
                    parseFloat(modelComparison.metrics.precision[0]) || 0,
                    parseFloat(modelComparison.metrics.recall[0]) || 0,
                    parseFloat(modelComparison.metrics.f1_score[0]) || 0,
                ] : [0, 0, 0, 0],
                backgroundColor: "rgba(40, 167, 69, 0.8)",
                borderColor: "#28a745",
                borderWidth: 2,
                borderRadius: 4
            },
            {
                label: "SVM",
                data: modelComparison.metrics ? [
                    parseFloat(modelComparison.metrics.accuracy[1]) || 0,
                    parseFloat(modelComparison.metrics.precision[1]) || 0,
                    parseFloat(modelComparison.metrics.recall[1]) || 0,
                    parseFloat(modelComparison.metrics.f1_score[1]) || 0,
                ] : [0, 0, 0, 0],
                backgroundColor: "rgba(220, 53, 69, 0.8)",
                borderColor: "#dc3545",
                borderWidth: 2,
                borderRadius: 4
            }
        ]
    };

    const rfPerformanceData = {
        labels: ["Accuracy", "Precision", "Recall", "F1-Score"],
        datasets: [{
            label: "Random Forest Performance",
            data: metrics.random_forest ? [
                parseFloat(metrics.random_forest.accuracy) || 0,
                parseFloat(metrics.random_forest.precision) || 0,
                parseFloat(metrics.random_forest.recall) || 0,
                parseFloat(metrics.random_forest.f1_score) || 0,
            ] : [0, 0, 0, 0],
            backgroundColor: ["rgba(13, 110, 253, 0.8)", "rgba(25, 135, 84, 0.8)", "rgba(255, 193, 7, 0.8)", "rgba(220, 53, 69, 0.8)"],
            borderColor: ["#0d6efd", "#198754", "#ffc107", "#dc3545"],
            borderWidth: 2,
            borderRadius: 4
        }]
    };
    // FIX END

    const lineData = {
        labels: historyTimeline.labels,
        datasets: [
            {
                label: "Benign Traffic",
                data: historyTimeline.benign,
                borderColor: "#28a745",
                backgroundColor: "rgba(40, 167, 69, 0.1)",
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 6
            },
            {
                label: "DDoS Traffic",
                data: historyTimeline.ddos,
                borderColor: "#dc3545",
                backgroundColor: "rgba(220, 53, 69, 0.1)",
                fill: true,
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 6
            }
        ]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    padding: 20,
                    usePointStyle: true,
                    color: '#fff'
                }
            },
            tooltip: {
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                titleColor: '#fff',
                bodyColor: '#fff',
                borderColor: '#495057',
                borderWidth: 1
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                max: 1,
                grid: { 
                    color: '#495057' 
                },
                ticks: { 
                    color: '#fff',
                    callback: function(value) {
                        return (value * 100).toFixed(0) + '%';
                    }
                },
                title: {
                    display: true,
                    text: 'Performance Score (%)',
                    color: '#fff',
                    font: {
                        size: 12,
                        weight: 'bold'
                    }
                }
            },
            x: {
                grid: { 
                    color: '#495057' 
                },
                ticks: { 
                    color: '#fff' 
                },
                title: {
                    display: true,
                    text: 'Evaluation Metrics',
                    color: '#fff',
                    font: {
                        size: 12,
                        weight: 'bold'
                    }
                }
            }
        }
    };

    const lineChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    padding: 20,
                    usePointStyle: true,
                    color: '#fff'
                }
            },
            tooltip: {
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                titleColor: '#fff',
                bodyColor: '#fff',
                borderColor: '#495057',
                borderWidth: 1
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: { 
                    color: '#495057' 
                },
                ticks: { 
                    color: '#fff' 
                },
                title: {
                    display: true,
                    text: 'Traffic Count',
                    color: '#fff',
                    font: {
                        size: 12,
                        weight: 'bold'
                    }
                }
            },
            x: {
                grid: { 
                    color: '#495057' 
                },
                ticks: { 
                    color: '#fff' 
                },
                title: {
                    display: true,
                    text: 'Time',
                    color: '#fff',
                    font: {
                        size: 12,
                        weight: 'bold'
                    }
                }
            }
        }
    };

    return (
        <>
            <link href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.0/css/bootstrap.min.css" rel="stylesheet" />
            <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet" />
            
            <div className="bg-dark text-light min-vh-100">
                <nav className="navbar navbar-dark bg-black shadow-sm">
                    <div className="container-fluid">
                        <span className="navbar-brand mb-0 h1">
                            <i className="fas fa-network-wired me-2 text-primary"></i>
                            Network Flow Analysis Dashboard
                        </span>
                        <div className="d-flex align-items-center text-light">
                            <div className="me-3">
                                <span className="badge bg-success me-1">{summary.predicted.BENIGN}</span>
                                <small>Benign</small>
                            </div>
                            <div className="me-3">
                                <span className="badge bg-danger me-1">{summary.predicted.DDoS}</span>
                                <small>DDoS</small>
                            </div>
                            <div>
                                <span className="badge bg-info me-1">{summary.totalEmitted}</span>
                                <small>Total</small>
                            </div>
                        </div>
                    </div>
                </nav>

                <div className="container-fluid py-4">
                    <div className="row g-4 mb-4">
                        <div className="col-12">
                            <div className="card bg-dark border-secondary shadow">
                                <div className="card-header bg-dark border-secondary d-flex justify-content-between align-items-center">
                                    <div>
                                        <h5 className="card-title text-light mb-0">
                                            <i className="fas fa-table text-primary me-2"></i>
                                            Network Flow Features Analysis
                                        </h5>
                                        <small className="text-muted">Recent network flow characteristics</small>
                                    </div>
                                    <span className="badge bg-primary">Live Data</span>
                                </div>
                                <div className="card-body p-0">
                                    <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                        <table className="table table-dark table-hover mb-0">
                                            <thead className="table-dark sticky-top">
                                                <tr className="bg-black">
                                                    <th scope="col" className="text-center border-secondary">Flow Duration</th>
                                                    <th scope="col" className="text-center border-secondary">Total Fwd Packets</th>
                                                    <th scope="col" className="text-center border-secondary">Total Backward Packets</th>
                                                    <th scope="col" className="text-center border-secondary">Packet Size Variance</th>
                                                    <th scope="col" className="text-center border-secondary">Flow IAT Mean</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {recent.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="5" className="text-center py-4 text-muted">
                                                            <i className="fas fa-inbox fa-2x mb-2 d-block"></i>
                                                            <div>No network flows to display</div>
                                                            <small>Click "Simulate DDoS Attack" to generate data</small>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    recent.slice(0, 10).map((flow, idx) => (
                                                        <tr key={idx} className={flow.predicted_label?.toLowerCase() === "ddos" ? "table-danger" : ""}>
                                                            <td className="text-center border-secondary">
                                                                <span className="fw-bold font-monospace">{flow['Flow Duration']?.toLocaleString()}</span>
                                                            </td>
                                                            <td className="text-center border-secondary">
                                                                <span className="fw-bold font-monospace">{flow['Total Fwd Packets']?.toLocaleString()}</span>
                                                            </td>
                                                            <td className="text-center border-secondary">
                                                                <span className="fw-bold font-monospace">{flow['Total Backward Packets']?.toLocaleString()}</span>
                                                            </td>
                                                            <td className="text-center border-secondary">
                                                                <span className="fw-bold font-monospace">{flow['Packet Length Variance']?.toLocaleString()}</span>
                                                            </td>
                                                            <td className="text-center border-secondary">
                                                                <span className="fw-bold font-monospace">{flow['Flow IAT Mean']}</span>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="row g-4 mb-4">
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-clock text-info fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Avg Flow Duration</h6>
                                    <h4 className="text-light mb-0">{flowStats.averageFlowDuration?.toLocaleString() || 0}</h4>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-arrow-right text-success fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Avg Fwd Packets</h6>
                                    <h4 className="text-light mb-0">{flowStats.averageFwdPackets?.toLocaleString() || 0}</h4>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-arrow-left text-warning fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Avg Back Packets</h6>
                                    <h4 className="text-light mb-0">{flowStats.averageBackwardPackets?.toLocaleString() || 0}</h4>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-chart-line text-danger fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Avg Packet Variance</h6>
                                    <h4 className="text-light mb-0">{flowStats.averagePacketVariance?.toLocaleString() || 0}</h4>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-stopwatch text-primary fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Avg IAT Mean</h6>
                                    <h4 className="text-light mb-0">{flowStats.averageIATMean || '0.00'}</h4>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-2 col-md-4 col-sm-6">
                            <div className="card bg-dark border-secondary text-center h-100">
                                <div className="card-body">
                                    <i className="fas fa-stream text-info fa-2x mb-2"></i>
                                    <h6 className="text-muted mb-1">Total Flows</h6>
                                    <h4 className="text-light mb-0">{flowStats.totalFlows || 0}</h4>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="row g-4 mb-4">
                        <div className="col-lg-4">
                            <div className="card bg-dark border-secondary h-100">
                                <div className="card-header bg-dark border-secondary pb-0">
                                    <h5 className="card-title text-light mb-0">
                                        <i className="fas fa-chart-pie text-primary me-2"></i>
                                        Traffic Distribution
                                    </h5>
                                    <small className="text-muted">Current traffic classification</small>
                                </div>
                                <div className="card-body">
                                    <div style={{ height: '300px' }}>
                                        <Pie data={pieData} options={{
                                            ...chartOptions,
                                            plugins: {
                                                ...chartOptions.plugins,
                                                tooltip: {
                                                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                                                    titleColor: '#fff',
                                                    bodyColor: '#fff',
                                                    borderColor: '#495057',
                                                    borderWidth: 1,
                                                    callbacks: {
                                                        label: function(context) {
                                                            const label = context.label || '';
                                                            const value = context.parsed || 0;
                                                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                                            return `${label}: ${value} (${percentage}%)`;
                                                        }
                                                    }
                                                }
                                            },
                                            scales: undefined
                                        }} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-lg-8">
                            <div className="card bg-dark border-secondary h-100">
                                <div className="card-header bg-dark border-secondary pb-0">
                                    <h5 className="card-title text-light mb-0">
                                        <i className="fas fa-chart-bar text-success me-2"></i>
                                        ML Model Performance Comparison
                                    </h5>
                                    <small className="text-muted">Random Forest vs SVM Performance Metrics</small>
                                </div>
                                <div className="card-body">
                                    <div style={{ height: '300px' }}>
                                        <Bar data={modelComparisonData} options={chartOptions} />
                                    </div>
                                    <div className="row mt-3 text-center">
                                        <div className="col-6">
                                            <small className="text-success">
                                                <i className="fas fa-tree me-1"></i>
                                                Random Forest: {modelComparison.training_info ? `${modelComparison.training_info.dataset_size} samples` : 'N/A'}
                                            </small>
                                        </div>
                                        <div className="col-6">
                                            <small className="text-danger">
                                                <i className="fas fa-vector-square me-1"></i>
                                                SVM: Cross-validation enabled
                                            </small>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="row g-4 mb-4">
                        <div className="col-lg-6">
                            <div className="card bg-dark border-secondary h-100">
                                <div className="card-header bg-dark border-secondary pb-0">
                                    <h5 className="card-title text-light mb-0">
                                        <i className="fas fa-tree text-success me-2"></i>
                                        Random Forest Detailed Metrics
                                    </h5>
                                    <small className="text-muted">Individual performance breakdown</small>
                                </div>
                                <div className="card-body">
                                    <div style={{ height: '280px' }}>
                                        <Bar data={rfPerformanceData} options={chartOptions} />
                                    </div>
                                    <div className="mt-3">
                                        <div className="row text-center">
                                            <div className="col-6">
                                                <small className="text-muted">Training Features</small>
                                                <div className="text-info fw-bold">
                                                    {modelComparison.training_info ? modelComparison.training_info.features_used.length : 10}
                                                </div>
                                            </div>
                                            <div className="col-6">
                                                <small className="text-muted">CV Folds</small>
                                                <div className="text-warning fw-bold">
                                                    {modelComparison.training_info ? modelComparison.training_info.cross_validation_folds : 5}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="col-lg-6">
                            <div className="card bg-dark border-secondary h-100">
                                <div className="card-header bg-dark border-secondary pb-0">
                                    <h5 className="card-title text-light mb-0">
                                        <i className="fas fa-chart-line text-info me-2"></i>
                                        Real-time Traffic Timeline
                                    </h5>
                                    <small className="text-muted">Live monitoring of network traffic patterns</small>
                                </div>
                                <div className="card-body">
                                    <div style={{ height: '280px' }}>
                                        <Line data={lineData} options={lineChartOptions} />
                                    </div>
                                    <div className="mt-3 text-center">
                                        <small className="text-muted">
                                            <i className="fas fa-clock me-1"></i>
                                            Updates every 3 seconds
                                        </small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="row g-4 mb-4">
                        <div className="col-12">
                            <div className="card bg-dark border-secondary">
                                <div className="card-body text-center">
                                    <h6 className="card-title text-muted mb-3">
                                        <i className="fas fa-cogs me-2"></i>
                                        Dashboard Controls
                                    </h6>
                                    <div className="btn-group" role="group">
                                        <button className="btn btn-outline-primary" onClick={pollData}>
                                            <i className="fas fa-sync-alt me-2"></i>
                                            Refresh Data
                                        </button>
                                        <button
                                            className={`btn ${simulating ? "btn-outline-secondary" : "btn-outline-warning"}`}
                                            onClick={handleSimulate}
                                            disabled={simulating}
                                        >
                                            {simulating ? (
                                                <>
                                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                                    Simulating DDoS Attack...
                                                </>
                                            ) : (
                                                <>
                                                    <i className="fas fa-bolt me-2"></i>
                                                    Simulate DDoS Attack
                                                </>
                                            )}
                                        </button>
                                        <button className="btn btn-outline-danger" onClick={handleReset}>
                                            <i className="fas fa-trash me-2"></i>
                                            Reset Dashboard
                                        </button>
                                    </div>
                                    <div className="mt-3">
                                        <small className="text-muted">
                                            <i className="fas fa-info-circle me-1"></i>
                                            Dashboard updates automatically every 3 seconds
                                        </small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <footer className="bg-black text-light py-3 border-top border-secondary">
                    <div className="container-fluid text-center">
                        <div className="row">
                            <div className="col-md-6 text-md-start">
                                <small>
                                    <i className="fas fa-shield-alt me-1 text-primary"></i>
                                    Network Flow Analysis System
                                </small>
                            </div>
                            <div className="col-md-6 text-md-end">
                                <small className="text-muted">
                                    Real-time DDoS Detection & Analysis • Powered by ML
                                </small>
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
            <script src="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.0/js/bootstrap.bundle.min.js"></script>
        </>
    );
}

export default App;