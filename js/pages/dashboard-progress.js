// ======================================== */
// PROGRESS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE PROGRESS DATA — loaded from Supabase
    // ======================================== */
    let mockData = { dailyData: [], subjectMastery: [], achievements: [], timeline: [] };
    const SUBJECT_COLORS = ['#1E3A8A', '#059669', '#7C3AED', '#DC2626', '#16A34A', '#D97706', '#0EA5E9', '#DB2777', '#65A30D', '#9333EA'];

    async function loadProgressData() {
        const { user } = await window.getCurrentUser();
        if (!user) {
            window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
            return false;
        }

        const { data: sessions, error } = await window.sb
            .from('practice_results')
            .select(`
                id, score, total_questions, created_at,
                practice_subject_results ( subject_id, score, subjects ( name ) )
            `)
            .eq('user_id', user.id)
            .order('created_at', { ascending: true })
            .limit(1000);

        if (error) {
            console.error('Failed to load progress data:', error);
            return true;
        }

        const allSessions = sessions || [];

        // Daily data: last 30 days
        const now = new Date();
        const dayBuckets = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(now.getDate() - i);
            dayBuckets.push({ date: d.toISOString().slice(0, 10), scores: [], questions: 0 });
        }
        allSessions.forEach(s => {
            const dateStr = s.created_at.slice(0, 10);
            const bucket = dayBuckets.find(b => b.date === dateStr);
            if (bucket) { bucket.scores.push(s.score || 0); bucket.questions += (s.total_questions || 0); }
        });
        mockData.dailyData = dayBuckets.map(b => ({
            date: b.date,
            score: b.scores.length ? Math.round(b.scores.reduce((a, c) => a + c, 0) / b.scores.length) : 0,
            questions: b.questions
        }));

        // Subject mastery: average score per subject
        const bySubject = {};
        allSessions.forEach(s => {
            (s.practice_subject_results || []).forEach(sr => {
                const name = sr.subjects ? sr.subjects.name : 'Other';
                if (!bySubject[name]) bySubject[name] = { total: 0, count: 0 };
                bySubject[name].total += (sr.score || 0);
                bySubject[name].count += 1;
            });
        });
        mockData.subjectMastery = Object.keys(bySubject).map((name, i) => ({
            subject: name,
            score: Math.round(bySubject[name].total / bySubject[name].count),
            color: SUBJECT_COLORS[i % SUBJECT_COLORS.length]
        }));

        // Achievements: derived from real activity
        const totalSessions = allSessions.length;
        const subjectsCovered = Object.keys(bySubject).length;
        const bestScore = allSessions.reduce((max, s) => Math.max(max, s.score || 0), 0);
        const hasPerfect = allSessions.some(s => s.score >= 100);

        // Streak: consecutive days with at least one session, ending today or yesterday
        const uniqueDays = [...new Set(allSessions.map(s => s.created_at.slice(0, 10)))].sort();
        let streak = 0;
        if (uniqueDays.length) {
            let cursor = new Date();
            for (let i = 0; i < 365; i++) {
                const dStr = cursor.toISOString().slice(0, 10);
                if (uniqueDays.includes(dStr)) {
                    streak++;
                    cursor.setDate(cursor.getDate() - 1);
                } else if (i === 0) {
                    cursor.setDate(cursor.getDate() - 1);
                    continue;
                } else {
                    break;
                }
            }
        }

        mockData.achievements = [
            { icon: 'fa-star', title: 'First Practice', description: 'Completed your first practice session', unlocked: totalSessions >= 1, date: allSessions[0]?.created_at?.slice(0, 10) },
            { icon: 'fa-fire', title: '5-Day Streak', description: 'Practiced for 5 consecutive days', unlocked: streak >= 5 },
            { icon: 'fa-trophy', title: 'Score 80%+', description: 'Achieved 80% or higher in a session', unlocked: bestScore >= 80 },
            { icon: 'fa-book', title: 'Master 5 Subjects', description: 'Practiced 5 different subjects', unlocked: subjectsCovered >= 5 },
            { icon: 'fa-rocket', title: '10-Day Streak', description: 'Practiced for 10 consecutive days', unlocked: streak >= 10 },
            { icon: 'fa-crown', title: 'Score 95%+', description: 'Achieved 95% or higher in a session', unlocked: bestScore >= 95 },
            { icon: 'fa-gem', title: 'Master 10 Subjects', description: 'Practiced 10 different subjects', unlocked: subjectsCovered >= 10 },
            { icon: 'fa-star-of-life', title: 'Perfect Score', description: 'Achieved 100% in a session', unlocked: hasPerfect },
            { icon: 'fa-infinity', title: '20-Day Streak', description: 'Practiced for 20 consecutive days', unlocked: streak >= 20 },
            { icon: 'fa-medal', title: '30 Sessions', description: 'Completed 30 practice sessions', unlocked: totalSessions >= 30 }
        ];

        // Timeline: recent notable sessions
        mockData.timeline = allSessions.slice(-10).reverse().map(s => {
            const subjNames = (s.practice_subject_results || []).map(sr => sr.subjects ? sr.subjects.name : null).filter(Boolean);
            return {
                date: s.created_at.slice(0, 10),
                event: s.score >= 100 ? 'Perfect Score!': s.score >= 80 ? 'Great Score': 'Practice Completed',
                description: `Scored ${Math.round(s.score)}% in ${subjNames.join(', ') || 'a'} practice`
            };
        });

        return true;
    }


    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const daysActive = document.getElementById('daysActive');
    const sessionsCompleted = document.getElementById('sessionsCompleted');
    const avgImprovement = document.getElementById('avgImprovement');
    const achievementsCount = document.getElementById('achievementsCount');
    const masteryGrid = document.getElementById('masteryGrid');
    const achievementsGrid = document.getElementById('achievementsGrid');
    const timeline = document.getElementById('timeline');

    // ======================================== */
    // UPDATE OVERVIEW
    // ======================================== */
    function updateOverview() {
        const data = mockData.dailyData;
        const activeDays = data.filter(d => d.questions > 0).length;
        const sessions = data.length;
        const firstScore = data[0]?.score || 0;
        const lastScore = data[data.length - 1]?.score || 0;
        const improvement = firstScore > 0 ? Math.round(((lastScore - firstScore) / firstScore) * 100) : 0;
        const unlockedAchievements = mockData.achievements.filter(a => a.unlocked).length;

        daysActive.textContent = activeDays;
        sessionsCompleted.textContent = sessions;
        avgImprovement.textContent = improvement + '%';
        achievementsCount.textContent = unlockedAchievements;
    }

    // ======================================== */
    // RENDER SUBJECT MASTERY
    // ======================================== */
    function renderSubjectMastery() {
        masteryGrid.innerHTML = mockData.subjectMastery.map(item => `
            <div class="mastery-item hover-lift">
                <div class="mastery-header">
                    <span class="mastery-name">${item.subject}</span>
                    <span class="mastery-score">${item.score}%</span>
                </div>
                <div class="mastery-bar">
                    <div class="mastery-fill" style="width: ${item.score}%; background: ${item.color};"></div>
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // RENDER ACHIEVEMENTS
    // ======================================== */
    function renderAchievements() {
        achievementsGrid.innerHTML = mockData.achievements.map(item => `
            <div class="achievement-item ${item.unlocked ? 'unlocked' : 'locked'} hover-lift">
                <div class="achievement-icon">
                    <i class="fas ${item.icon}"></i>
                </div>
                <div class="achievement-content">
                    <h4 class="achievement-title">${item.title}</h4>
                    <p class="achievement-description">${item.description}</p>
                    ${item.unlocked && item.date ? `<span class="achievement-date"><i class="fas fa-calendar-alt"></i> ${new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>` : ''}
                    ${!item.unlocked ? '<span class="achievement-locked"><i class="fas fa-lock"></i> Locked</span>' : ''}
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // RENDER TIMELINE
    // ======================================== */
    function renderTimeline() {
        timeline.innerHTML = mockData.timeline.map(item => `
            <div class="timeline-item">
                <div class="timeline-dot"></div>
                <div class="timeline-content">
                    <div class="timeline-header">
                        <span class="timeline-date">${new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                    <h4 class="timeline-title">${item.event}</h4>
                    <p class="timeline-description">${item.description}</p>
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // PROGRESS CHART
    // ======================================== */
    let progressChart = null;

    function initChart(period = 'week') {
        const ctx = document.getElementById('progressChart');
        if (!ctx) return;

        let data = [...mockData.dailyData];
        if (period === 'week') {
            data = data.slice(-7);
        } else if (period === 'month') {
            data = data.slice(-30);
        }

        const labels = data.map(d => {
            const date = new Date(d.date);
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });

        const scores = data.map(d => d.score);
        const questions = data.map(d => d.questions);

        // Destroy existing chart if any
        if (progressChart) {
            progressChart.destroy();
        }

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const textColor = isDark ? '#94A3B8' : '#64748B';
        const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

        progressChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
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
                        pointRadius: 4,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Questions',
                        data: questions,
                        borderColor: '#1E3A8A',
                        backgroundColor: 'rgba(30, 58, 138, 0.1)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#1E3A8A',
                        pointBorderColor: '#FFFFFF',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'circle',
                            padding: 20,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12,
                                color: textColor
                            }
                        }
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
                                return context.dataset.label + ': ' + context.parsed.y + (context.dataset.label.includes('Score') ? '%' : '');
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
                    y1: {
                        position: 'right',
                        beginAtZero: true,
                        grid: {
                            display: false
                        },
                        ticks: {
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
            initChart(period);
        });
    });

    // ======================================== */
    // EXPORT DATA
    // ======================================== */
    const exportBtn = document.getElementById('exportProgress');
    if (exportBtn) {
        exportBtn.addEventListener('click', function() {
            // Create CSV data
            const headers = ['Date', 'Score (%)', 'Questions'];
            const rows = mockData.dailyData.map(d => [
                d.date,
                d.score,
                d.questions
            ]);

            const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
            
            // Create download
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ace-varsity-jamb-progress-${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            showToast('Progress data exported successfully!', 'success');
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
                initChart(period);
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
    console.log('Ace Varsity JAMB - Progress');
    console.log('Track your learning journey and monitor improvement.');
    console.log('Export your progress data with the Export button');

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    async function init() {
        const ok = await loadProgressData();
        if (!ok) return;
        updateOverview();
        renderSubjectMastery();
        renderAchievements();
        renderTimeline();
        initChart('week');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();