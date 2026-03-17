// === Ingestion Service Interactive Training ===

(function () {
  'use strict';

  // --- State ---
  const TOTAL_SECTIONS = 8;
  const STORAGE_KEY = 'ingestion-training-progress';

  let state = loadState();

  function defaultState() {
    return {
      currentSection: 0,
      sectionsVisited: [],
      quizzes: {},    // sectionIndex -> { answered: true, score: n, total: n }
      exercises: {},  // sectionIndex -> { completed: true }
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...defaultState(), ...JSON.parse(saved) };
    } catch (e) { /* ignore */ }
    return defaultState();
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  // --- Navigation ---
  function navigateTo(index) {
    if (index < 0 || index >= TOTAL_SECTIONS) return;
    state.currentSection = index;
    if (!state.sectionsVisited.includes(index)) {
      state.sectionsVisited.push(index);
    }
    saveState();
    render();
  }

  function render() {
    // Sections
    document.querySelectorAll('.section').forEach((el, i) => {
      el.classList.toggle('active', i === state.currentSection);
    });

    // Nav items
    document.querySelectorAll('.nav-item').forEach((el, i) => {
      el.classList.toggle('active', i === state.currentSection);
      const check = el.querySelector('.nav-check');
      const done = isSectionComplete(i);
      check.classList.toggle('completed', done);
      check.textContent = done ? '\u2713' : (i + 1);
    });

    // Progress
    updateProgress();
  }

  function isSectionComplete(index) {
    if (!state.sectionsVisited.includes(index)) return false;
    // Sections with quizzes: 1,2,3,4,5,6 (0-indexed)
    const quizSections = [1, 2, 3, 4, 5, 6];
    const exerciseSections = [1, 2, 3, 4, 5];
    let complete = true;
    if (quizSections.includes(index) && !state.quizzes[index]) complete = false;
    if (exerciseSections.includes(index) && !state.exercises[index]) complete = false;
    return complete;
  }

  function updateProgress() {
    let completed = 0;
    for (let i = 0; i < TOTAL_SECTIONS; i++) {
      if (isSectionComplete(i)) completed++;
    }
    const pct = Math.round((completed / TOTAL_SECTIONS) * 100);
    const fill = document.querySelector('.progress-fill');
    const label = document.querySelector('.progress-pct');
    if (fill) fill.style.width = pct + '%';
    if (label) label.textContent = pct + '%';
  }

  // --- Quiz Logic ---
  function initQuizzes() {
    document.querySelectorAll('.quiz-container').forEach(container => {
      const sectionIdx = parseInt(container.dataset.section, 10);
      const questions = container.querySelectorAll('.quiz-question');

      // Restore state
      if (state.quizzes[sectionIdx]) {
        container.classList.add('submitted');
      }

      const submitBtn = container.querySelector('.quiz-submit .btn');
      if (!submitBtn) return;

      submitBtn.addEventListener('click', () => {
        if (container.classList.contains('submitted')) return;

        let score = 0;
        let total = questions.length;
        let allAnswered = true;

        questions.forEach(q => {
          const selected = q.querySelector('.quiz-option.selected');
          if (!selected) {
            allAnswered = false;
            return;
          }
          const correct = q.dataset.correct;
          const feedback = q.querySelector('.quiz-feedback');
          const isCorrect = selected.dataset.value === correct;

          if (isCorrect) {
            score++;
            selected.classList.add('correct');
            feedback.className = 'quiz-feedback show correct';
            feedback.textContent = selected.dataset.explanation || 'Correct!';
          } else {
            selected.classList.add('incorrect');
            // Highlight correct answer
            q.querySelectorAll('.quiz-option').forEach(opt => {
              if (opt.dataset.value === correct) opt.classList.add('correct');
            });
            feedback.className = 'quiz-feedback show incorrect';
            feedback.textContent = selected.dataset.wrongExplanation || q.querySelector('[data-value="' + correct + '"]').dataset.explanation || 'Incorrect. See the correct answer highlighted above.';
          }
        });

        if (!allAnswered) {
          alert('Please answer all questions before submitting.');
          return;
        }

        container.classList.add('submitted');
        const scoreEl = container.querySelector('.quiz-score');
        if (scoreEl) {
          scoreEl.textContent = 'Score: ' + score + '/' + total + (score === total ? ' — Perfect!' : '');
          scoreEl.classList.add('show');
        }

        state.quizzes[sectionIdx] = { answered: true, score, total };
        saveState();
        render();
        checkSectionBanner(sectionIdx);
      });

      // Option selection
      questions.forEach(q => {
        q.querySelectorAll('.quiz-option').forEach(opt => {
          opt.addEventListener('click', () => {
            if (container.classList.contains('submitted')) return;
            q.querySelectorAll('.quiz-option').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
          });
        });
      });
    });
  }

  // --- Exercise Logic ---
  function initExercises() {
    initExercise1();
    initExercise2();
    initExercise3();
    initExercise4();
    initExercise5();
  }

  // Exercise 1: Auth sequence ordering
  function initExercise1() {
    const container = document.getElementById('exercise-1');
    if (!container) return;
    const sectionIdx = 1;

    if (state.exercises[sectionIdx]) {
      showExerciseComplete(container);
      return;
    }

    const items = container.querySelectorAll('.sequence-item');
    let draggedEl = null;

    items.forEach(item => {
      item.draggable = true;
      item.addEventListener('dragstart', e => {
        draggedEl = item;
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        draggedEl = null;
        updateSequenceNumbers(container);
      });
      item.addEventListener('dragover', e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const list = item.parentNode;
        const afterEl = getDragAfterElement(list, e.clientY);
        if (afterEl) {
          list.insertBefore(draggedEl, afterEl);
        } else {
          list.appendChild(draggedEl);
        }
      });
    });

    const checkBtn = container.querySelector('.exercise-check-btn');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        const currentOrder = Array.from(container.querySelectorAll('.sequence-item'))
          .map(el => el.dataset.step);
        const correct = ['1', '2', '3', '4'];
        const isCorrect = currentOrder.join(',') === correct.join(',');

        const feedback = container.querySelector('.exercise-feedback');
        container.querySelectorAll('.sequence-item').forEach((el, i) => {
          el.classList.remove('correct-pos', 'incorrect-pos');
          el.classList.add(currentOrder[i] === correct[i] ? 'correct-pos' : 'incorrect-pos');
        });

        if (isCorrect) {
          feedback.className = 'exercise-feedback show success';
          feedback.textContent = 'Correct! The authentication flow follows: Access Swagger \u2192 Redirect to Keycloak \u2192 Login & receive JWT \u2192 Use token for API calls.';
          state.exercises[sectionIdx] = { completed: true };
          saveState();
          render();
          checkSectionBanner(sectionIdx);
        } else {
          feedback.className = 'exercise-feedback show error';
          feedback.textContent = 'Not quite right. Review the authentication steps and try reordering them.';
        }
      });
    }
  }

  function getDragAfterElement(list, y) {
    const items = [...list.querySelectorAll('.sequence-item:not(.dragging)')];
    return items.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  function updateSequenceNumbers(container) {
    container.querySelectorAll('.sequence-item .sequence-num').forEach((num, i) => {
      num.textContent = i + 1;
    });
  }

  // Exercise 2: Build JSON config
  function initExercise2() {
    const container = document.getElementById('exercise-2');
    if (!container) return;
    const sectionIdx = 2;

    if (state.exercises[sectionIdx]) {
      showExerciseComplete(container);
      return;
    }

    const previewEl = container.querySelector('.api-response-body');
    const fields = container.querySelectorAll('.exercise-form input, .exercise-form select');

    function updatePreview() {
      const name = container.querySelector('[name="connector-name"]')?.value || '';
      const dbHost = container.querySelector('[name="db-host"]')?.value || '';
      const dbPort = container.querySelector('[name="db-port"]')?.value || '';
      const dbName = container.querySelector('[name="db-name"]')?.value || '';
      const tables = container.querySelector('[name="db-tables"]')?.value || '';
      const secretRef = container.querySelector('[name="secret-ref"]')?.value || '';

      const json = {
        "connector.name": name,
        "database.hostname": dbHost,
        "database.port": parseInt(dbPort) || 3306,
        "database.dbname": dbName,
        "database.include.tables": tables.split(',').map(t => t.trim()).filter(Boolean),
        "database.credentials.secret": secretRef
      };

      if (previewEl) {
        previewEl.textContent = JSON.stringify(json, null, 2);
      }
    }

    fields.forEach(f => f.addEventListener('input', updatePreview));
    updatePreview();

    const checkBtn = container.querySelector('.exercise-check-btn');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        const name = container.querySelector('[name="connector-name"]')?.value?.trim();
        const dbHost = container.querySelector('[name="db-host"]')?.value?.trim();
        const dbPort = container.querySelector('[name="db-port"]')?.value?.trim();
        const dbName = container.querySelector('[name="db-name"]')?.value?.trim();
        const tables = container.querySelector('[name="db-tables"]')?.value?.trim();
        const secretRef = container.querySelector('[name="secret-ref"]')?.value?.trim();

        const feedback = container.querySelector('.exercise-feedback');
        const errors = [];

        if (!name) errors.push('Connector name is required.');
        if (!dbHost) errors.push('Database hostname is required.');
        if (!dbPort || isNaN(parseInt(dbPort))) errors.push('Database port must be a number.');
        if (!dbName) errors.push('Database name is required.');
        if (!tables) errors.push('At least one table must be specified.');
        if (!secretRef) errors.push('Secret reference is required for credentials.');

        if (errors.length > 0) {
          feedback.className = 'exercise-feedback show error';
          feedback.innerHTML = 'Validation errors:<br>' + errors.map(e => '\u2022 ' + e).join('<br>');
        } else {
          feedback.className = 'exercise-feedback show success';
          feedback.textContent = 'Configuration looks good! All required fields are filled. In a real deployment, the API would now validate this against the schema and deploy to Kafka Connect.';
          state.exercises[sectionIdx] = { completed: true };
          saveState();
          render();
          checkSectionBanner(sectionIdx);
        }
      });
    }
  }

  // Exercise 3: Deploy connector (POST request)
  function initExercise3() {
    const container = document.getElementById('exercise-3');
    if (!container) return;
    const sectionIdx = 3;

    if (state.exercises[sectionIdx]) {
      showExerciseComplete(container);
      return;
    }

    const sendBtn = container.querySelector('.api-send-btn');
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        const urlInput = container.querySelector('.api-url-input');
        const bodyInput = container.querySelector('.api-body-input');
        const responseEl = container.querySelector('.api-response');
        const statusBadge = container.querySelector('.status-badge');
        const responseBody = container.querySelector('.api-response-body');

        const url = urlInput?.value?.trim() || '';
        const body = bodyInput?.value?.trim() || '';

        responseEl.classList.add('show');

        // Check URL pattern
        const urlPattern = /\/api\/tenants\/\w+\/connectors/;
        if (!urlPattern.test(url)) {
          statusBadge.className = 'status-badge error';
          statusBadge.textContent = '404 Not Found';
          responseBody.textContent = JSON.stringify({
            error: "Not Found",
            message: "The endpoint URL doesn't match the expected pattern: /api/tenants/{tenantId}/connectors",
            hint: "Make sure your URL follows: /api/tenants/{tenantId}/connectors"
          }, null, 2);
          return;
        }

        // Check body is valid JSON
        let parsed;
        try {
          parsed = JSON.parse(body);
        } catch (e) {
          statusBadge.className = 'status-badge error';
          statusBadge.textContent = '400 Bad Request';
          responseBody.textContent = JSON.stringify({
            error: "Bad Request",
            message: "Invalid JSON in request body: " + e.message,
            hint: "Check your JSON syntax — ensure all keys are quoted and values use correct types."
          }, null, 2);
          return;
        }

        // Check required fields
        const required = ['connector.name'];
        const missing = required.filter(f => !parsed[f]);
        if (missing.length > 0) {
          statusBadge.className = 'status-badge error';
          statusBadge.textContent = '400 Bad Request';
          responseBody.textContent = JSON.stringify({
            error: "Bad Request",
            message: "Missing required fields: " + missing.join(', '),
            hint: "Ensure all required fields are present in your configuration."
          }, null, 2);
          return;
        }

        // Success
        statusBadge.className = 'status-badge success';
        statusBadge.textContent = '201 Created';
        responseBody.textContent = JSON.stringify({
          status: "CREATED",
          connector: {
            name: parsed['connector.name'],
            state: "RUNNING",
            tasksCount: 1,
            type: parsed['connector.type'] || 'source'
          },
          message: "Connector deployed successfully. Kafka Connect configuration generated and applied.",
          timestamp: new Date().toISOString()
        }, null, 2);

        state.exercises[sectionIdx] = { completed: true };
        saveState();
        render();
        checkSectionBanner(sectionIdx);
      });
    }

    // Method button toggles (visual only for this exercise)
    container.querySelectorAll('.method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.method-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  // Exercise 4: Lifecycle scenario
  function initExercise4() {
    const container = document.getElementById('exercise-4');
    if (!container) return;
    const sectionIdx = 4;

    if (state.exercises[sectionIdx]) {
      showExerciseComplete(container);
      return;
    }

    const scenarios = container.querySelectorAll('.scenario-exercise');
    let scenarioResults = {};

    scenarios.forEach((scenario, idx) => {
      const options = scenario.querySelectorAll('.quiz-option');
      const feedback = scenario.querySelector('.exercise-feedback');
      const correct = scenario.dataset.correct;

      options.forEach(opt => {
        opt.addEventListener('click', () => {
          if (scenario.classList.contains('answered')) return;
          options.forEach(o => o.classList.remove('selected', 'correct', 'incorrect'));
          opt.classList.add('selected');
        });
      });

      const checkBtn = scenario.querySelector('.exercise-check-btn');
      if (checkBtn) {
        checkBtn.addEventListener('click', () => {
          if (scenario.classList.contains('answered')) return;
          const selected = scenario.querySelector('.quiz-option.selected');
          if (!selected) {
            alert('Please select an answer.');
            return;
          }

          scenario.classList.add('answered');
          const isCorrect = selected.dataset.value === correct;

          if (isCorrect) {
            selected.classList.add('correct');
            feedback.className = 'exercise-feedback show success';
            feedback.textContent = scenario.dataset.successMsg || 'Correct!';
          } else {
            selected.classList.add('incorrect');
            options.forEach(o => { if (o.dataset.value === correct) o.classList.add('correct'); });
            feedback.className = 'exercise-feedback show error';
            feedback.textContent = scenario.dataset.errorMsg || 'Not quite. See the correct answer highlighted.';
          }

          scenarioResults[idx] = isCorrect;

          // Check if all scenarios answered
          if (Object.keys(scenarioResults).length === scenarios.length) {
            const allCorrect = Object.values(scenarioResults).every(Boolean);
            if (allCorrect) {
              state.exercises[sectionIdx] = { completed: true };
              saveState();
              render();
              checkSectionBanner(sectionIdx);
            }
          }
        });
      }
    });
  }

  // Exercise 5: Status check
  function initExercise5() {
    const container = document.getElementById('exercise-5');
    if (!container) return;
    const sectionIdx = 5;

    if (state.exercises[sectionIdx]) {
      showExerciseComplete(container);
      return;
    }

    const sendBtn = container.querySelector('.api-send-btn');
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        const urlInput = container.querySelector('.api-url-input');
        const responseEl = container.querySelector('.api-response');
        const statusBadge = container.querySelector('.status-badge');
        const responseBody = container.querySelector('.api-response-body');

        const url = urlInput?.value?.trim() || '';
        responseEl.classList.add('show');

        const statusPattern = /\/api\/tenants\/\w+\/connectors\/\w[\w-]*\/status/;
        if (!statusPattern.test(url)) {
          statusBadge.className = 'status-badge error';
          statusBadge.textContent = '404 Not Found';
          responseBody.textContent = JSON.stringify({
            error: "Not Found",
            message: "URL must match: /api/tenants/{tenantId}/connectors/{connectorName}/status",
            hint: "Check the status endpoint pattern described in Section 6."
          }, null, 2);
          return;
        }

        statusBadge.className = 'status-badge success';
        statusBadge.textContent = '200 OK';
        responseBody.textContent = JSON.stringify({
          connector: {
            name: "my-mysql-connector",
            state: "RUNNING",
            workerId: "kafka-connect-01:8083"
          },
          tasks: [
            { id: 0, state: "RUNNING", workerId: "kafka-connect-01:8083" }
          ],
          type: "source"
        }, null, 2);

        // Show question about the response
        const questionEl = container.querySelector('.status-question');
        if (questionEl) questionEl.style.display = 'block';
      });
    }

    // Answer question about status
    const questionCheck = container.querySelector('.status-question .exercise-check-btn');
    if (questionCheck) {
      questionCheck.addEventListener('click', () => {
        const selected = container.querySelector('.status-question .quiz-option.selected');
        if (!selected) {
          alert('Please select an answer.');
          return;
        }
        const feedback = container.querySelector('.status-question .exercise-feedback');
        if (selected.dataset.value === 'running') {
          feedback.className = 'exercise-feedback show success';
          feedback.textContent = 'Correct! The connector and its task are both in RUNNING state, meaning everything is healthy.';
          state.exercises[sectionIdx] = { completed: true };
          saveState();
          render();
          checkSectionBanner(sectionIdx);
        } else {
          feedback.className = 'exercise-feedback show error';
          feedback.textContent = 'Look at the "state" field in both the connector and tasks sections of the response.';
        }
      });
    }

    container.querySelectorAll('.status-question .quiz-option').forEach(opt => {
      opt.addEventListener('click', () => {
        container.querySelectorAll('.status-question .quiz-option').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
      });
    });

    // Method buttons
    container.querySelectorAll('.method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.method-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  function showExerciseComplete(container) {
    const feedback = container.querySelector('.exercise-feedback');
    if (feedback) {
      feedback.className = 'exercise-feedback show success';
      feedback.textContent = 'You have already completed this exercise.';
    }
  }

  function checkSectionBanner(sectionIdx) {
    const section = document.querySelectorAll('.section')[sectionIdx];
    if (!section) return;
    const banner = section.querySelector('.section-complete-banner');
    if (banner && isSectionComplete(sectionIdx)) {
      banner.classList.add('show');
    }
  }

  // --- Mobile Menu ---
  function initMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const sidebar = document.querySelector('.sidebar');
    if (hamburger && sidebar) {
      hamburger.addEventListener('click', () => {
        sidebar.classList.toggle('open');
      });
      // Close on nav click (mobile)
      sidebar.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
          sidebar.classList.remove('open');
        });
      });
    }
  }

  // --- Init ---
  function init() {
    // Nav clicks
    document.querySelectorAll('.nav-item').forEach((el, i) => {
      el.addEventListener('click', () => navigateTo(i));
    });

    // Prev/Next buttons
    document.querySelectorAll('.btn-prev').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(state.currentSection - 1));
    });
    document.querySelectorAll('.btn-next').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(state.currentSection + 1));
    });

    initQuizzes();
    initExercises();
    initMobileMenu();

    // Navigate to saved section
    navigateTo(state.currentSection);

    // Check all banners for already complete sections
    for (let i = 0; i < TOTAL_SECTIONS; i++) {
      checkSectionBanner(i);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
