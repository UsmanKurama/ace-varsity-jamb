// ======================================== */
// RESULTS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE RESULT DATA — loaded from Supabase
    // ======================================== */
    let mockResults = [];

    // A session's "level" is really its difficulty, except mock exams store
    // 'mixed' (they pull from every difficulty tier) — label those as "Mock Exam".
    function levelLabel(level) {
        return level === 'mixed' ? 'Mock Exam' : level.charAt(0).toUpperCase() + level.slice(1);
    }

    async function loadResults() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }

        const { data, error } = await window.sb
            .from('practice_results')
            .select(`
                id, session_id, total_questions, correct_count, score, created_at,
                practice_sessions ( difficulty ),
                practice_subject_results ( subjects ( name ) )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(200);

        if (error) {
            console.error('Failed to load results:', error);
            mockResults = [];
            return true;
        }

        mockResults = (data || []).map(r => {
            const subjectNames = (r.practice_subject_results || []).map(sr => sr.subjects ? sr.subjects.name : null).filter(Boolean);
            return {
                id: r.session_id,
                date: r.created_at.slice(0, 10),
                subject: subjectNames.length ? subjectNames.join(', ') : 'General',
                level: r.practice_sessions ? r.practice_sessions.difficulty : '-',
                score: Math.round(r.score || 0),
                total: r.total_questions,
                correct: r.correct_count
            };
        });

        return true;
    }

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const overallScore = document.getElementById('overallScore');
    const overallRing = document.getElementById('overallRing');
    const totalSessions = document.getElementById('totalSessions');
    const totalQuestionsAnswered = document.getElementById('totalQuestionsAnswered');
    const correctPercentage = document.getElementById('correctPercentage');
    const bestScoreResult = document.getElementById('bestScoreResult');
    const streakDays = document.getElementById('streakDays');
    const totalTimeSpent = document.getElementById('totalTimeSpent');
    const resultsBody = document.getElementById('resultsBody');
    const subjectPerfGrid = document.getElementById('subjectPerfGrid');
    const levelPerfGrid = document.getElementById('levelPerfGrid');

    // ======================================== */
    // CALCULATE STATS
    // ======================================== */
    function calculateStats(data) {
        const total = data.length;
        const totalQ = data.reduce((sum, item) => sum + item.total, 0);
        const totalCorrect = data.reduce((sum, item) => sum + item.correct, 0);
        const avgScore = total > 0 ? Math.round(data.reduce((sum, item) => sum + item.score, 0) / total) : 0;
        const best = total > 0 ? Math.max(...data.map(item => item.score)) : 0;
        const accuracy = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;

        // Calculate streak
        let streak = 0;
        const sortedDates = data.map(item => new Date(item.date)).sort((a, b) => b - a);
        if (sortedDates.length > 0) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            // Check if there's a practice today
            const hasToday = sortedDates.some(d => {
                const dCopy = new Date(d);
                dCopy.setHours(0, 0, 0, 0);
                return dCopy.getTime() === today.getTime();
            });

            if (hasToday) {
                streak = 1;
                // Check consecutive days
                let currentDate = new Date(today);
                currentDate.setDate(currentDate.getDate() - 1);
                
                while (true) {
                    const hasDate = sortedDates.some(d => {
                        const dCopy = new Date(d);
                        dCopy.setHours(0, 0, 0, 0);
                        return dCopy.getTime() === currentDate.getTime();
                    });
                    if (hasDate) {
                        streak++;
                        currentDate.setDate(currentDate.getDate() - 1);
                    } else {
                        break;
                    }
                }
            } else {
                // Check if there's practice yesterday
                const yesterday = new Date(today);
                yesterday.setDate(yesterday.getDate() - 1);
                const hasYesterday = sortedDates.some(d => {
                    const dCopy = new Date(d);
                    dCopy.setHours(0, 0, 0, 0);
                    return dCopy.getTime() === yesterday.getTime();
                });
                if (hasYesterday) {
                    streak = 1;
                    let currentDate = new Date(yesterday);
                    currentDate.setDate(currentDate.getDate() - 1);
                    while (true) {
                        const hasDate = sortedDates.some(d => {
                            const dCopy = new Date(d);
                            dCopy.setHours(0, 0, 0, 0);
                            return dCopy.getTime() === currentDate.getTime();
                        });
                        if (hasDate) {
                            streak++;
                            currentDate.setDate(currentDate.getDate() - 1);
                        } else {
                            break;
                        }
                    }
                }
            }
        }

        // Calculate total time (simulate)
        const totalTime = total * 12; // Assume average 12 minutes per session

        return {
            total,
            totalQ,
            totalCorrect,
            avgScore,
            best,
            accuracy,
            streak,
            totalTime,
            totalHours: Math.floor(totalTime / 60),
            totalMinutes: totalTime % 60
        };
    }

    // ======================================== */
    // UPDATE OVERVIEW
    // ======================================== */
    function updateOverview(data) {
        const stats = calculateStats(data);

        // Update overall score ring
        overallScore.textContent = stats.avgScore + '%';
        const circumference = 326.73;
        const offset = circumference - (stats.avgScore / 100) * circumference;
        overallRing.style.strokeDashoffset = offset;
        
        // Set ring color
        const ringColor = stats.avgScore >= 70 ? '#10B981' : 
                         stats.avgScore >= 50 ? '#F59E0B' : '#EF4444';
        overallRing.style.stroke = ringColor;

        // Update stats
        totalSessions.textContent = stats.total;
        totalQuestionsAnswered.textContent = stats.totalQ.toLocaleString();
        correctPercentage.textContent = stats.accuracy + '%';
        bestScoreResult.textContent = stats.best + '%';
        streakDays.textContent = stats.streak;
        totalTimeSpent.textContent = `${stats.totalHours}h ${stats.totalMinutes}m`;
    }

    // ======================================== */
    // RENDER RECENT RESULTS
    // ======================================== */
    function renderRecentResults(data) {
        const recent = data.slice(0, 8);
        
        resultsBody.innerHTML = recent.map(item => {
            const date = new Date(item.date);
            const formattedDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const statusClass = item.score >= 70 ? 'status-passed' : 
                               item.score >= 50 ? 'status-average' : 'status-failed';
            const statusText = item.score >= 70 ? 'Passed' : 
                              item.score >= 50 ? 'Average' : 'Needs Improvement';
            const levelClass = item.level;

            return `
                <tr>
                    <td>${formattedDate}</td>
                    <td>${item.subject}</td>
                    <td><span class="level-badge level-${levelClass}">${levelLabel(item.level)}</span></td>
                    <td class="score-cell">${item.score}%</td>
                    <td>${item.total}</td>
                    <td>${item.correct}</td>
                    <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        }).join('');
    }

    // ======================================== */
    // RENDER SUBJECT PERFORMANCE
    // ======================================== */
    function renderSubjectPerformance(data) {
        const subjectMap = {};
        data.forEach(item => {
            if (!subjectMap[item.subject]) {
                subjectMap[item.subject] = { scores: [], total: 0, count: 0 };
            }
            subjectMap[item.subject].scores.push(item.score);
            subjectMap[item.subject].total += item.score;
            subjectMap[item.subject].count++;
        });

        const colors = {
            'Use of English': '#1E3A8A',
            'Mathematics': '#059669',
            'Physics': '#7C3AED',
            'Chemistry': '#DC2626',
            'Biology': '#16A34A',
            'Economics': '#D97706',
            'Government': '#7C3AED'
        };

        const subjects = Object.keys(subjectMap);
        const totalSubjects = subjects.length;
        const avgPerSubject = subjects.map(name => ({
            name,
            avg: Math.round(subjectMap[name].total / subjectMap[name].count)
        }));

        // Sort by score descending
        avgPerSubject.sort((a, b) => b.avg - a.avg);

        subjectPerfGrid.innerHTML = avgPerSubject.map(subj => `
            <div class="subject-perf-item hover-lift">
                <div class="subject-perf-header">
                    <span class="subject-perf-name">${subj.name}</span>
                    <span class="subject-perf-score">${subj.avg}%</span>
                </div>
                <div class="subject-perf-bar">
                    <div class="subject-perf-fill" style="width: ${subj.avg}%; background: ${colors[subj.name] || '#F59E0B'};"></div>
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // RENDER LEVEL PERFORMANCE
    // ======================================== */
    function renderLevelPerformance(data) {
        const levelMap = {
            easy: { scores: [], total: 0, count: 0 },
            moderate: { scores: [], total: 0, count: 0 },
            advanced: { scores: [], total: 0, count: 0 },
            mixed: { scores: [], total: 0, count: 0 }
        };

        data.forEach(item => {
            if (levelMap[item.level]) {
                levelMap[item.level].scores.push(item.score);
                levelMap[item.level].total += item.score;
                levelMap[item.level].count++;
            }
        });

        const levelColors = {
            easy: '#10B981',
            moderate: '#F59E0B',
            advanced: '#8B5CF6',
            mixed: '#1E3A8A'
        };

        const levelLabels = {
            easy: 'Easy',
            moderate: 'Moderate',
            advanced: 'Advanced',
            mixed: 'Mock Exam'
        };

        const levels = Object.keys(levelMap).filter(key => levelMap[key].count > 0);
        const totalLevels = levels.length;

        levelPerfGrid.innerHTML = levels.map(level => {
            const avg = Math.round(levelMap[level].total / levelMap[level].count);
            return `
                <div class="level-perf-item hover-lift">
                    <div class="level-perf-header">
                        <span class="level-perf-name">${levelLabels[level]}</span>
                        <span class="level-perf-score">${avg}%</span>
                    </div>
                    <div class="level-perf-bar">
                        <div class="level-perf-fill" style="width: ${avg}%; background: ${levelColors[level]};"></div>
                    </div>
                    <span class="level-perf-count">${levelMap[level].count} sessions</span>
                </div>
            `;
        }).join('');
    }

    // ======================================== */
    // PERFORMANCE CHART
    // ======================================== */
    let performanceChart = null;

    function initChart(data, period = 'week') {
        const ctx = document.getElementById('performanceChart');
        if (!ctx) return;

        // Filter data by period
        let filtered = [...data];
        if (period === 'week') {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            filtered = data.filter(item => new Date(item.date) >= weekAgo);
        } else if (period === 'month') {
            const monthAgo = new Date();
            monthAgo.setDate(monthAgo.getDate() - 30);
            filtered = data.filter(item => new Date(item.date) >= monthAgo);
        }

        // Sort by date
        filtered.sort((a, b) => new Date(a.date) - new Date(b.date));

        const labels = filtered.map(item => {
            const d = new Date(item.date);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });

        const scores = filtered.map(item => item.score);

        // Destroy existing chart if any
        if (performanceChart) {
            performanceChart.destroy();
        }

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const textColor = isDark ? '#94A3B8' : '#64748B';
        const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

        performanceChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Score (%)',
                    data: scores,
                    borderColor: '#F59E0B',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#F59E0B',
                    pointBorderColor: '#FFFFFF',
                    pointBorderWidth: 2,
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: isDark ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255,255,255,0.95)',
                        titleColor: isDark ? '#F1F5F9' : '#1E293B',
                        bodyColor: isDark ? '#94A3B8' : '#475569',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderWidth: 1,
                        cornerRadius: 8,
                        padding: 12,
                        callbacks: {
                            label: function(context) {
                                return 'Score: ' + context.parsed.y + '%';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: {
                            color: gridColor
                        },
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            },
                            color: textColor,
                            font: { size: 11 }
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: textColor,
                            font: { size: 11 }
                        }
                    }
                }
            }
        });
    }

    // ======================================== */
    // CHART PERIOD CONTROLS
    // ======================================== */
    const chartBtns = document.querySelectorAll('.chart-btn');
    chartBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            chartBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const period = this.dataset.period;
            initChart(mockResults, period);
        });
    });

    // ======================================== */
    // EXPORT RESULTS
    // ======================================== */
    const exportBtn = document.getElementById('exportResults');
    if (exportBtn) {
        exportBtn.addEventListener('click', function() {
            // Create CSV data
            const headers = ['Date', 'Subject', 'Level', 'Score', 'Total Questions', 'Correct'];
            const rows = mockResults.map(item => [
                item.date,
                item.subject,
                item.level,
                item.score + '%',
                item.total,
                item.correct
            ]);

            const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
            
            // Create download
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ace-varsity-jamb-results-${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // Show toast
            showToast('Results exported successfully!', 'success');
        });
    }

    // ======================================== */
    // TOAST NOTIFICATION
    // ======================================== */
    const TOAST_ICONS = {
        success: { icon: 'fa-circle-check', color: '#10B981' },
        warning: { icon: 'fa-triangle-exclamation', color: '#F59E0B' },
        error: { icon: 'fa-circle-exclamation', color: '#EF4444' },
        info: { icon: 'fa-circle-info', color: 'var(--primary-gold, #F59E0B)' }
    };

    function showToast(message, type = 'info') {
        const toast = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');
        const toastIcon = document.getElementById('toastIcon');
        if (!toast || !toastText) return;

        toastText.textContent = message;
        if (toastIcon) {
            const iconInfo = TOAST_ICONS[type] || TOAST_ICONS.info;
            toastIcon.className = `fas ${iconInfo.icon}`;
            toastIcon.style.color = iconInfo.color;
        }
        toast.className = `newsletter-toast ${type}`;
        toast.style.display = 'flex';

        if (type === 'success') {
            toast.style.borderLeftColor = '#10B981';
            toast.style.background = 'rgba(16, 185, 129, 0.15)';
        } else {
            toast.style.borderLeftColor = 'var(--primary-gold)';
            toast.style.background = 'rgba(15, 25, 45, 0.95)';
        }

        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.style.display = 'none';
            }, 300);
        }, 3000);
    }

    // ======================================== */
    // DARK MODE OBSERVER FOR CHART
    // ======================================== */
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.attributeName === 'data-theme') {
                const activeBtn = document.querySelector('.chart-btn.active');
                const period = activeBtn ? activeBtn.dataset.period : 'week';
                initChart(mockResults, period);
            }
        });
    });

    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Results');
    console.log('Export your results as CSV with the Export button');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    async function init() {
        const ok = await loadResults();
        if (!ok) return;
        updateOverview(mockResults);
        renderRecentResults(mockResults);
        renderSubjectPerformance(mockResults);
        renderLevelPerformance(mockResults);
        initChart(mockResults, 'week');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();