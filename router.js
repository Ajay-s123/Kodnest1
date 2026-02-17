// Routes configuration
const routes = {
  '/': 'renderLanding',
  '/dashboard': 'renderDashboard',
  '/saved': 'renderSaved',
  '/digest': 'renderDigest',
  '/settings': 'renderSettings',
  '/proof': 'renderProof',
  '/jt/proof': 'renderFinalProof',
  '/jt/07-test': 'renderTestChecklist',
  '/jt/08-ship': 'renderShip'
};

// State
let filteredJobs = [...jobsData];
let filters = { keyword: '', location: '', mode: '', experience: '', source: '', sort: 'latest', status: '' };
let showOnlyMatches = false;

// Helper: Get preferences
function getPreferences() {
  return JSON.parse(localStorage.getItem('jobTrackerPreferences') || 'null');
}

// Helper: Save preferences
function savePreferences(prefs) {
  localStorage.setItem('jobTrackerPreferences', JSON.stringify(prefs));
}

// Helper: Get saved jobs
function getSavedJobs() {
  return JSON.parse(localStorage.getItem('savedJobs') || '[]');
}

// Helper: Get job status
function getJobStatus(jobId) {
  const statuses = JSON.parse(localStorage.getItem('jobTrackerStatus') || '{}');
  return statuses[jobId] || 'Not Applied';
}

// Helper: Set job status
function setJobStatus(jobId, status) {
  const statuses = JSON.parse(localStorage.getItem('jobTrackerStatus') || '{}');
  statuses[jobId] = status;
  localStorage.setItem('jobTrackerStatus', JSON.stringify(statuses));
  
  // Save status change history
  const history = JSON.parse(localStorage.getItem('jobTrackerStatusHistory') || '[]');
  const job = jobsData.find(j => j.id === jobId);
  if (job) {
    history.unshift({
      jobId,
      title: job.title,
      company: job.company,
      status,
      date: new Date().toISOString()
    });
    // Keep only last 20 updates
    if (history.length > 20) history.pop();
    localStorage.setItem('jobTrackerStatusHistory', JSON.stringify(history));
  }
  
  showToast(`Status updated: ${status}`);
}

// Helper: Get status history
function getStatusHistory() {
  return JSON.parse(localStorage.getItem('jobTrackerStatusHistory') || '[]');
}

// Helper: Get status badge class
function getStatusBadgeClass(status) {
  const statusMap = {
    'Not Applied': 'status-badge--not-applied',
    'Applied': 'status-badge--applied',
    'Rejected': 'status-badge--rejected',
    'Selected': 'status-badge--selected'
  };
  return statusMap[status] || 'status-badge--not-applied';
}

// Show toast notification
function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

// Helper: Save job
function saveJob(jobId) {
  const saved = getSavedJobs();
  if (!saved.includes(jobId)) {
    saved.push(jobId);
    localStorage.setItem('savedJobs', JSON.stringify(saved));
  }
}

// Helper: Unsave job
function unsaveJob(jobId) {
  const saved = getSavedJobs().filter(id => id !== jobId);
  localStorage.setItem('savedJobs', JSON.stringify(saved));
}

// Helper: Format posted time
function formatPostedTime(days) {
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  return `${days} days ago`;
}

// Calculate match score
function calculateMatchScore(job) {
  const prefs = getPreferences();
  if (!prefs) return 0;

  let score = 0;

  // +25 if any roleKeyword appears in job.title
  if (prefs.roleKeywords && prefs.roleKeywords.length > 0) {
    const titleLower = job.title.toLowerCase();
    if (prefs.roleKeywords.some(kw => titleLower.includes(kw.toLowerCase()))) {
      score += 25;
    }
  }

  // +15 if any roleKeyword appears in job.description
  if (prefs.roleKeywords && prefs.roleKeywords.length > 0) {
    const descLower = job.description.toLowerCase();
    if (prefs.roleKeywords.some(kw => descLower.includes(kw.toLowerCase()))) {
      score += 15;
    }
  }

  // +15 if job.location matches preferredLocations
  if (prefs.preferredLocations && prefs.preferredLocations.length > 0) {
    if (prefs.preferredLocations.includes(job.location)) {
      score += 15;
    }
  }

  // +10 if job.mode matches preferredMode
  if (prefs.preferredMode && prefs.preferredMode.length > 0) {
    if (prefs.preferredMode.includes(job.mode)) {
      score += 10;
    }
  }

  // +10 if job.experience matches experienceLevel
  if (prefs.experienceLevel && job.experience === prefs.experienceLevel) {
    score += 10;
  }

  // +15 if overlap between job.skills and user.skills
  if (prefs.skills && prefs.skills.length > 0) {
    const hasOverlap = job.skills.some(skill => 
      prefs.skills.some(userSkill => 
        skill.toLowerCase().includes(userSkill.toLowerCase()) || 
        userSkill.toLowerCase().includes(skill.toLowerCase())
      )
    );
    if (hasOverlap) {
      score += 15;
    }
  }

  // +5 if postedDaysAgo <= 2
  if (job.postedDaysAgo <= 2) {
    score += 5;
  }

  // +5 if source is LinkedIn
  if (job.source === 'LinkedIn') {
    score += 5;
  }

  // Cap at 100
  return Math.min(score, 100);
}

// Get match badge class
function getMatchBadgeClass(score) {
  if (score >= 80) return 'match-badge--high';
  if (score >= 60) return 'match-badge--medium';
  if (score >= 40) return 'match-badge--low';
  return 'match-badge--none';
}

// Apply filters
function applyFilters() {
  const prefs = getPreferences();
  
  filteredJobs = jobsData.filter(job => {
    if (filters.keyword && !job.title.toLowerCase().includes(filters.keyword.toLowerCase()) && 
        !job.company.toLowerCase().includes(filters.keyword.toLowerCase())) return false;
    if (filters.location && !job.location.toLowerCase().includes(filters.location.toLowerCase())) return false;
    if (filters.mode && job.mode !== filters.mode) return false;
    if (filters.experience && job.experience !== filters.experience) return false;
    if (filters.source && job.source !== filters.source) return false;
    
    // Apply status filter
    if (filters.status) {
      const jobStatus = getJobStatus(job.id);
      if (jobStatus !== filters.status) return false;
    }
    
    // Apply match threshold filter
    if (showOnlyMatches && prefs) {
      const score = calculateMatchScore(job);
      if (score < prefs.minMatchScore) return false;
    }
    
    return true;
  });

  // Sorting
  if (filters.sort === 'latest') {
    filteredJobs.sort((a, b) => a.postedDaysAgo - b.postedDaysAgo);
  } else if (filters.sort === 'match') {
    filteredJobs.sort((a, b) => calculateMatchScore(b) - calculateMatchScore(a));
  } else if (filters.sort === 'salary') {
    filteredJobs.sort((a, b) => {
      const extractNum = (str) => {
        const match = str.match(/(\d+)/);
        return match ? parseInt(match[1]) : 0;
      };
      return extractNum(b.salaryRange) - extractNum(a.salaryRange);
    });
  }
}

// Render job card
function renderJobCard(job, showUnsave = false) {
  const isSaved = getSavedJobs().includes(job.id);
  const prefs = getPreferences();
  const matchScore = prefs ? calculateMatchScore(job) : 0;
  const badgeClass = getMatchBadgeClass(matchScore);
  const status = getJobStatus(job.id);
  const statusClass = getStatusBadgeClass(status);
  
  return `
    <div class="job-card">
      <div class="job-card__header">
        <div>
          <h3 class="job-card__title">${job.title}</h3>
          <div class="job-card__company">${job.company}</div>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          ${prefs ? `<span class="match-badge ${badgeClass}">${matchScore}% match</span>` : ''}
          <span class="job-card__badge">${job.source}</span>
        </div>
      </div>
      <div class="job-card__meta">
        <span>${job.location}</span>
        <span>•</span>
        <span>${job.mode}</span>
        <span>•</span>
        <span>${job.experience}</span>
        <span>•</span>
        <span>${formatPostedTime(job.postedDaysAgo)}</span>
      </div>
      <div class="job-card__salary">${job.salaryRange}</div>
      <div style="margin-bottom: 8px;">
        <select class="status-select" onchange="setJobStatusAndRefresh(${job.id}, this.value)">
          <option value="Not Applied" ${status === 'Not Applied' ? 'selected' : ''}>Not Applied</option>
          <option value="Applied" ${status === 'Applied' ? 'selected' : ''}>Applied</option>
          <option value="Rejected" ${status === 'Rejected' ? 'selected' : ''}>Rejected</option>
          <option value="Selected" ${status === 'Selected' ? 'selected' : ''}>Selected</option>
        </select>
      </div>
      <div class="job-card__actions">
        <button class="btn btn--secondary btn--small" onclick="viewJob(${job.id})">View</button>
        ${showUnsave ? 
          `<button class="btn btn--secondary btn--small" onclick="unsaveJobAndRefresh(${job.id})">Unsave</button>` :
          `<button class="btn btn--secondary btn--small" onclick="saveJobAndUpdate(${job.id})">${isSaved ? 'Saved' : 'Save'}</button>`
        }
        <button class="btn btn--primary btn--small" onclick="window.open('${job.applyUrl}', '_blank')">Apply</button>
      </div>
    </div>
  `;
}

function setJobStatusAndRefresh(jobId, status) {
  setJobStatus(jobId, status);
  router();
}

// View job modal
function viewJob(jobId) {
  const job = jobsData.find(j => j.id === jobId);
  if (!job) return;

  const modal = `
    <div class="modal" onclick="closeModal(event)">
      <div class="modal__content" onclick="event.stopPropagation()">
        <div class="modal__header">
          <div>
            <h2 class="modal__title">${job.title}</h2>
            <div class="job-card__company">${job.company}</div>
          </div>
          <button class="modal__close" onclick="closeModal()">&times;</button>
        </div>
        <div class="modal__section">
          <div class="modal__label">Location & Mode</div>
          <p>${job.location} • ${job.mode}</p>
        </div>
        <div class="modal__section">
          <div class="modal__label">Experience</div>
          <p>${job.experience}</p>
        </div>
        <div class="modal__section">
          <div class="modal__label">Salary</div>
          <p>${job.salaryRange}</p>
        </div>
        <div class="modal__section">
          <div class="modal__label">Skills Required</div>
          <div class="modal__skills">
            ${job.skills.map(skill => `<span class="modal__skill">${skill}</span>`).join('')}
          </div>
        </div>
        <div class="modal__section">
          <div class="modal__label">Description</div>
          <p>${job.description}</p>
        </div>
        <div class="modal__section">
          <div class="modal__label">Source</div>
          <p>${job.source} • ${formatPostedTime(job.postedDaysAgo)}</p>
        </div>
      </div>
    </div>
  `;
  document.getElementById('modal').innerHTML = modal;
}

function closeModal(event) {
  if (!event || event.target.classList.contains('modal')) {
    document.getElementById('modal').innerHTML = '';
  }
}

function saveJobAndUpdate(jobId) {
  saveJob(jobId);
  router();
}

function unsaveJobAndRefresh(jobId) {
  unsaveJob(jobId);
  router();
}

function toggleMatchFilter() {
  showOnlyMatches = !showOnlyMatches;
  router();
}

// Landing page
function renderLanding() {
  return `
    <div class="landing">
      <h1 class="landing__headline">Stop Missing The Right Jobs.</h1>
      <p class="landing__subtext">Precision-matched job discovery delivered daily at 9AM.</p>
      <a href="#/settings" class="btn btn--primary">Start Tracking</a>
    </div>
  `;
}

// Dashboard page
function renderDashboard() {
  applyFilters();
  const prefs = getPreferences();
  
  return `
    <div class="dashboard">
      <h1 class="dashboard__title">Dashboard</h1>
      
      ${!prefs ? `
        <div class="banner">
          <p class="banner__text">Set your preferences to activate intelligent matching.</p>
          <a href="#/settings" class="btn btn--primary">Go to Settings</a>
        </div>
      ` : ''}
      
      ${prefs ? `
        <div class="toggle">
          <input type="checkbox" class="toggle__checkbox" id="matchToggle" 
            ${showOnlyMatches ? 'checked' : ''} onchange="toggleMatchFilter()">
          <label class="toggle__label" for="matchToggle">Show only jobs above my threshold (${prefs.minMatchScore}%)</label>
        </div>
      ` : ''}
      
      <div class="filter-bar">
        <div class="filter-bar__grid">
          <div class="filter-bar__field">
            <label class="filter-bar__label">Search</label>
            <input type="text" class="filter-bar__input" placeholder="Title or company" 
              value="${filters.keyword}" onchange="updateFilter('keyword', this.value)">
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Location</label>
            <select class="filter-bar__select" onchange="updateFilter('location', this.value)">
              <option value="">All Locations</option>
              <option value="Bangalore" ${filters.location === 'Bangalore' ? 'selected' : ''}>Bangalore</option>
              <option value="Pune" ${filters.location === 'Pune' ? 'selected' : ''}>Pune</option>
              <option value="Hyderabad" ${filters.location === 'Hyderabad' ? 'selected' : ''}>Hyderabad</option>
              <option value="Mumbai" ${filters.location === 'Mumbai' ? 'selected' : ''}>Mumbai</option>
              <option value="Chennai" ${filters.location === 'Chennai' ? 'selected' : ''}>Chennai</option>
              <option value="Gurgaon" ${filters.location === 'Gurgaon' ? 'selected' : ''}>Gurgaon</option>
              <option value="Noida" ${filters.location === 'Noida' ? 'selected' : ''}>Noida</option>
            </select>
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Mode</label>
            <select class="filter-bar__select" onchange="updateFilter('mode', this.value)">
              <option value="">All Modes</option>
              <option value="Remote" ${filters.mode === 'Remote' ? 'selected' : ''}>Remote</option>
              <option value="Hybrid" ${filters.mode === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
              <option value="Onsite" ${filters.mode === 'Onsite' ? 'selected' : ''}>Onsite</option>
            </select>
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Experience</label>
            <select class="filter-bar__select" onchange="updateFilter('experience', this.value)">
              <option value="">All Levels</option>
              <option value="Fresher" ${filters.experience === 'Fresher' ? 'selected' : ''}>Fresher</option>
              <option value="0-1" ${filters.experience === '0-1' ? 'selected' : ''}>0-1 Years</option>
              <option value="1-3" ${filters.experience === '1-3' ? 'selected' : ''}>1-3 Years</option>
              <option value="3-5" ${filters.experience === '3-5' ? 'selected' : ''}>3-5 Years</option>
            </select>
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Source</label>
            <select class="filter-bar__select" onchange="updateFilter('source', this.value)">
              <option value="">All Sources</option>
              <option value="LinkedIn" ${filters.source === 'LinkedIn' ? 'selected' : ''}>LinkedIn</option>
              <option value="Naukri" ${filters.source === 'Naukri' ? 'selected' : ''}>Naukri</option>
              <option value="Indeed" ${filters.source === 'Indeed' ? 'selected' : ''}>Indeed</option>
            </select>
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Sort By</label>
            <select class="filter-bar__select" onchange="updateFilter('sort', this.value)">
              <option value="latest" ${filters.sort === 'latest' ? 'selected' : ''}>Latest</option>
              ${prefs ? `<option value="match" ${filters.sort === 'match' ? 'selected' : ''}>Match Score</option>` : ''}
              <option value="salary" ${filters.sort === 'salary' ? 'selected' : ''}>Salary</option>
            </select>
          </div>
          <div class="filter-bar__field">
            <label class="filter-bar__label">Status</label>
            <select class="filter-bar__select" onchange="updateFilter('status', this.value)">
              <option value="">All</option>
              <option value="Not Applied" ${filters.status === 'Not Applied' ? 'selected' : ''}>Not Applied</option>
              <option value="Applied" ${filters.status === 'Applied' ? 'selected' : ''}>Applied</option>
              <option value="Rejected" ${filters.status === 'Rejected' ? 'selected' : ''}>Rejected</option>
              <option value="Selected" ${filters.status === 'Selected' ? 'selected' : ''}>Selected</option>
            </select>
          </div>
        </div>
      </div>

      ${filteredJobs.length > 0 ? 
        filteredJobs.map(job => renderJobCard(job)).join('') :
        '<div class="empty-state"><h2 class="empty-state__title">No roles match your criteria</h2><p class="empty-state__text">Adjust filters or lower threshold.</p></div>'
      }
    </div>
  `;
}

function updateFilter(key, value) {
  filters[key] = value;
  router();
}

// Settings page
function renderSettings() {
  const prefs = getPreferences() || {
    roleKeywords: [],
    preferredLocations: [],
    preferredMode: [],
    experienceLevel: '',
    skills: [],
    minMatchScore: 40
  };

  return `
    <div class="settings">
      <h1 class="settings__title">Settings</h1>
      <form class="settings__form" onsubmit="savePreferencesForm(event)">
        <div class="form-group">
          <label class="form-group__label">Role Keywords (comma-separated)</label>
          <input type="text" id="roleKeywords" class="form-group__input" 
            placeholder="e.g. Developer, Engineer, Intern" 
            value="${prefs.roleKeywords.join(', ')}">
        </div>
        
        <div class="form-group">
          <label class="form-group__label">Preferred Locations</label>
          <select id="preferredLocations" class="form-group__select" multiple size="5">
            <option value="Bangalore" ${prefs.preferredLocations.includes('Bangalore') ? 'selected' : ''}>Bangalore</option>
            <option value="Pune" ${prefs.preferredLocations.includes('Pune') ? 'selected' : ''}>Pune</option>
            <option value="Hyderabad" ${prefs.preferredLocations.includes('Hyderabad') ? 'selected' : ''}>Hyderabad</option>
            <option value="Mumbai" ${prefs.preferredLocations.includes('Mumbai') ? 'selected' : ''}>Mumbai</option>
            <option value="Chennai" ${prefs.preferredLocations.includes('Chennai') ? 'selected' : ''}>Chennai</option>
            <option value="Gurgaon" ${prefs.preferredLocations.includes('Gurgaon') ? 'selected' : ''}>Gurgaon</option>
            <option value="Noida" ${prefs.preferredLocations.includes('Noida') ? 'selected' : ''}>Noida</option>
          </select>
        </div>
        
        <div class="checkbox-group">
          <label class="checkbox-group__label">Preferred Mode</label>
          <div class="checkbox-group__options">
            <div class="checkbox-group__option">
              <input type="checkbox" id="modeRemote" class="checkbox-group__checkbox" value="Remote" 
                ${prefs.preferredMode.includes('Remote') ? 'checked' : ''}>
              <label for="modeRemote">Remote</label>
            </div>
            <div class="checkbox-group__option">
              <input type="checkbox" id="modeHybrid" class="checkbox-group__checkbox" value="Hybrid" 
                ${prefs.preferredMode.includes('Hybrid') ? 'checked' : ''}>
              <label for="modeHybrid">Hybrid</label>
            </div>
            <div class="checkbox-group__option">
              <input type="checkbox" id="modeOnsite" class="checkbox-group__checkbox" value="Onsite" 
                ${prefs.preferredMode.includes('Onsite') ? 'checked' : ''}>
              <label for="modeOnsite">Onsite</label>
            </div>
          </div>
        </div>
        
        <div class="form-group">
          <label class="form-group__label">Experience Level</label>
          <select id="experienceLevel" class="form-group__select">
            <option value="">Select level</option>
            <option value="Fresher" ${prefs.experienceLevel === 'Fresher' ? 'selected' : ''}>Fresher</option>
            <option value="0-1" ${prefs.experienceLevel === '0-1' ? 'selected' : ''}>0-1 Years</option>
            <option value="1-3" ${prefs.experienceLevel === '1-3' ? 'selected' : ''}>1-3 Years</option>
            <option value="3-5" ${prefs.experienceLevel === '3-5' ? 'selected' : ''}>3-5 Years</option>
          </select>
        </div>
        
        <div class="form-group">
          <label class="form-group__label">Skills (comma-separated)</label>
          <input type="text" id="skills" class="form-group__input" 
            placeholder="e.g. Java, React, Python" 
            value="${prefs.skills.join(', ')}">
        </div>
        
        <div class="slider-group">
          <label class="slider-group__label">
            <span>Minimum Match Score</span>
            <span id="minMatchScoreValue">${prefs.minMatchScore}%</span>
          </label>
          <input type="range" id="minMatchScore" class="slider-group__input" 
            min="0" max="100" value="${prefs.minMatchScore}" 
            oninput="document.getElementById('minMatchScoreValue').textContent = this.value + '%'">
        </div>
        
        <button type="submit" class="btn btn--primary">Save Preferences</button>
      </form>
    </div>
  `;
}

function savePreferencesForm(event) {
  event.preventDefault();
  
  const roleKeywords = document.getElementById('roleKeywords').value
    .split(',').map(s => s.trim()).filter(s => s);
  
  const preferredLocations = Array.from(document.getElementById('preferredLocations').selectedOptions)
    .map(opt => opt.value);
  
  const preferredMode = [];
  if (document.getElementById('modeRemote').checked) preferredMode.push('Remote');
  if (document.getElementById('modeHybrid').checked) preferredMode.push('Hybrid');
  if (document.getElementById('modeOnsite').checked) preferredMode.push('Onsite');
  
  const experienceLevel = document.getElementById('experienceLevel').value;
  
  const skills = document.getElementById('skills').value
    .split(',').map(s => s.trim()).filter(s => s);
  
  const minMatchScore = parseInt(document.getElementById('minMatchScore').value);
  
  const prefs = {
    roleKeywords,
    preferredLocations,
    preferredMode,
    experienceLevel,
    skills,
    minMatchScore
  };
  
  savePreferences(prefs);
  window.location.hash = '#/dashboard';
}

// Saved page
function renderSaved() {
  const savedIds = getSavedJobs();
  const savedJobs = jobsData.filter(job => savedIds.includes(job.id));

  return `
    <div class="dashboard">
      <h1 class="dashboard__title">Saved</h1>
      ${savedJobs.length > 0 ? 
        savedJobs.map(job => renderJobCard(job, true)).join('') :
        '<div class="empty-state"><h2 class="empty-state__title">No saved jobs yet</h2><p class="empty-state__text">Jobs you save will appear here for easy access.</p></div>'
      }
    </div>
  `;
}

// Digest page
function renderDigest() {
  const prefs = getPreferences();
  
  if (!prefs) {
    return `
      <div class="dashboard">
        <h1 class="dashboard__title">Digest</h1>
        <div class="banner">
          <p class="banner__text">Set preferences to generate a personalized digest.</p>
          <a href="#/settings" class="btn btn--primary">Go to Settings</a>
        </div>
      </div>
    `;
  }
  
  const today = new Date().toISOString().split('T')[0];
  const digestKey = `jobTrackerDigest_${today}`;
  let digest = JSON.parse(localStorage.getItem(digestKey) || 'null');
  
  // Get recent status updates
  const statusHistory = getStatusHistory().slice(0, 10);
  
  if (!digest) {
    return `
      <div class="dashboard">
        <h1 class="dashboard__title">Digest</h1>
        <div class="digest-container">
          ${statusHistory.length > 0 ? `
            <div class="status-updates">
              <h3 class="status-updates__title">Recent Status Updates</h3>
              ${statusHistory.map(update => {
                const statusClass = getStatusBadgeClass(update.status);
                const date = new Date(update.date);
                return `
                  <div class="status-update-item">
                    <div class="status-update-item__title">${update.title}</div>
                    <div class="status-update-item__meta">
                      ${update.company} • 
                      <span class="status-badge ${statusClass}">${update.status}</span> • 
                      ${date.toLocaleDateString()}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
          
          <div class="empty-state">
            <h2 class="empty-state__title">No digest generated yet</h2>
            <p class="empty-state__text">Generate your personalized 9AM digest.</p>
            <button class="btn btn--primary" onclick="generateDigest()">Generate Today's 9AM Digest (Simulated)</button>
          </div>
          <p class="digest-note">Demo Mode: Daily 9AM trigger simulated manually.</p>
        </div>
      </div>
    `;
  }
  
  const digestJobs = jobsData.filter(job => digest.jobIds.includes(job.id));
  
  if (digestJobs.length === 0) {
    return `
      <div class="dashboard">
        <h1 class="dashboard__title">Digest</h1>
        <div class="digest-container">
          ${statusHistory.length > 0 ? `
            <div class="status-updates">
              <h3 class="status-updates__title">Recent Status Updates</h3>
              ${statusHistory.map(update => {
                const statusClass = getStatusBadgeClass(update.status);
                const date = new Date(update.date);
                return `
                  <div class="status-update-item">
                    <div class="status-update-item__title">${update.title}</div>
                    <div class="status-update-item__meta">
                      ${update.company} • 
                      <span class="status-badge ${statusClass}">${update.status}</span> • 
                      ${date.toLocaleDateString()}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
          
          <div class="empty-state">
            <h2 class="empty-state__title">No matching roles today</h2>
            <p class="empty-state__text">Check again tomorrow.</p>
            <button class="btn btn--secondary" onclick="regenerateDigest()">Regenerate Digest</button>
          </div>
          <p class="digest-note">Demo Mode: Daily 9AM trigger simulated manually.</p>
        </div>
      </div>
    `;
  }
  
  return `
    <div class="dashboard">
      <h1 class="dashboard__title">Digest</h1>
      <div class="digest-container">
        ${statusHistory.length > 0 ? `
          <div class="status-updates">
            <h3 class="status-updates__title">Recent Status Updates</h3>
            ${statusHistory.map(update => {
              const statusClass = getStatusBadgeClass(update.status);
              const date = new Date(update.date);
              return `
                <div class="status-update-item">
                  <div class="status-update-item__title">${update.title}</div>
                  <div class="status-update-item__meta">
                    ${update.company} • 
                    <span class="status-badge ${statusClass}">${update.status}</span> • 
                    ${date.toLocaleDateString()}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        
        <div class="digest-header">
          <h2 class="digest-header__title">Top 10 Jobs For You — 9AM Digest</h2>
          <p class="digest-header__date">${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        
        <div class="digest-actions">
          <button class="btn btn--secondary" onclick="copyDigestToClipboard()">Copy Digest to Clipboard</button>
          <button class="btn btn--secondary" onclick="createEmailDraft()">Create Email Draft</button>
          <button class="btn btn--secondary" onclick="regenerateDigest()">Regenerate</button>
        </div>
        
        <div class="digest-card">
          ${digestJobs.map(job => {
            const matchScore = calculateMatchScore(job);
            const badgeClass = getMatchBadgeClass(matchScore);
            return `
              <div class="digest-job">
                <div class="digest-job__header">
                  <div>
                    <h3 class="digest-job__title">${job.title}</h3>
                    <div class="digest-job__company">${job.company}</div>
                  </div>
                  <span class="match-badge ${badgeClass}">${matchScore}% match</span>
                </div>
                <div class="digest-job__meta">
                  ${job.location} • ${job.mode} • ${job.experience}
                </div>
                <button class="btn btn--primary btn--small" onclick="window.open('${job.applyUrl}', '_blank')">Apply</button>
              </div>
            `;
          }).join('')}
          
          <div class="digest-footer">
            This digest was generated based on your preferences.
          </div>
        </div>
        
        <p class="digest-note">Demo Mode: Daily 9AM trigger simulated manually.</p>
      </div>
    </div>
  `;
}

function generateDigest() {
  const prefs = getPreferences();
  if (!prefs) return;
  
  // Get top 10 jobs sorted by match score then recency
  const scoredJobs = jobsData.map(job => ({
    ...job,
    matchScore: calculateMatchScore(job)
  }));
  
  scoredJobs.sort((a, b) => {
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    return a.postedDaysAgo - b.postedDaysAgo;
  });
  
  const top10 = scoredJobs.slice(0, 10);
  
  const today = new Date().toISOString().split('T')[0];
  const digestKey = `jobTrackerDigest_${today}`;
  
  const digest = {
    date: today,
    jobIds: top10.map(j => j.id)
  };
  
  localStorage.setItem(digestKey, JSON.stringify(digest));
  router();
}

function regenerateDigest() {
  const today = new Date().toISOString().split('T')[0];
  const digestKey = `jobTrackerDigest_${today}`;
  localStorage.removeItem(digestKey);
  generateDigest();
}

function copyDigestToClipboard() {
  const today = new Date().toISOString().split('T')[0];
  const digestKey = `jobTrackerDigest_${today}`;
  const digest = JSON.parse(localStorage.getItem(digestKey) || 'null');
  
  if (!digest) return;
  
  const digestJobs = jobsData.filter(job => digest.jobIds.includes(job.id));
  
  let text = `Top 10 Jobs For You — 9AM Digest\n`;
  text += `${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\n\n`;
  
  digestJobs.forEach((job, index) => {
    const matchScore = calculateMatchScore(job);
    text += `${index + 1}. ${job.title} at ${job.company}\n`;
    text += `   Location: ${job.location} | Mode: ${job.mode} | Experience: ${job.experience}\n`;
    text += `   Match Score: ${matchScore}%\n`;
    text += `   Apply: ${job.applyUrl}\n\n`;
  });
  
  text += `This digest was generated based on your preferences.`;
  
  navigator.clipboard.writeText(text).then(() => {
    alert('Digest copied to clipboard!');
  });
}

function createEmailDraft() {
  const today = new Date().toISOString().split('T')[0];
  const digestKey = `jobTrackerDigest_${today}`;
  const digest = JSON.parse(localStorage.getItem(digestKey) || 'null');
  
  if (!digest) return;
  
  const digestJobs = jobsData.filter(job => digest.jobIds.includes(job.id));
  
  let body = `Top 10 Jobs For You — 9AM Digest%0D%0A`;
  body += `${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}%0D%0A%0D%0A`;
  
  digestJobs.forEach((job, index) => {
    const matchScore = calculateMatchScore(job);
    body += `${index + 1}. ${job.title} at ${job.company}%0D%0A`;
    body += `   Location: ${job.location} | Mode: ${job.mode} | Experience: ${job.experience}%0D%0A`;
    body += `   Match Score: ${matchScore}%25%0D%0A`;
    body += `   Apply: ${job.applyUrl}%0D%0A%0D%0A`;
  });
  
  body += `This digest was generated based on your preferences.`;
  
  const subject = 'My 9AM Job Digest';
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${body}`;
}

// Proof page
function renderProof() {
  return `
    <div class="proof">
      <h1 class="proof__title">Proof</h1>
      <div class="empty-state">
        <h2 class="empty-state__title">Project Artifacts</h2>
        <p class="empty-state__text">Submit your project proof and artifacts.</p>
        <a href="#/jt/proof" class="btn btn--primary">Go to Final Proof</a>
      </div>
    </div>
  `;
}

// Get project artifacts
function getProjectArtifacts() {
  return JSON.parse(localStorage.getItem('jobTrackerArtifacts') || '{}');
}

// Save project artifacts
function saveProjectArtifacts(artifacts) {
  localStorage.setItem('jobTrackerArtifacts', JSON.stringify(artifacts));
}

// Validate URL
function isValidUrl(url) {
  if (!url) return false;
  try {
    new URL(url);
    return url.startsWith('http://') || url.startsWith('https://');
  } catch {
    return false;
  }
}

// Check if project is shipped
function isProjectShipped() {
  const artifacts = getProjectArtifacts();
  const hasAllLinks = artifacts.lovableLink && artifacts.githubLink && artifacts.deployedUrl;
  const allTestsPassed = getTestChecklist().every(item => item === true);
  return hasAllLinks && allTestsPassed;
}

// Get project status
function getProjectStatus() {
  const artifacts = getProjectArtifacts();
  const hasAnyLink = artifacts.lovableLink || artifacts.githubLink || artifacts.deployedUrl;
  const hasAllLinks = artifacts.lovableLink && artifacts.githubLink && artifacts.deployedUrl;
  const allTestsPassed = getTestChecklist().every(item => item === true);
  
  if (hasAllLinks && allTestsPassed) return 'Shipped';
  if (hasAnyLink || allTestsPassed) return 'In Progress';
  return 'Not Started';
}

// Final Proof page
function renderFinalProof() {
  const artifacts = getProjectArtifacts();
  const status = getProjectStatus();
  const shipped = isProjectShipped();
  
  const steps = [
    { name: 'Step 1: Setup Design System', completed: true },
    { name: 'Step 2: Route Skeleton', completed: true },
    { name: 'Step 3: Premium App Skeleton', completed: true },
    { name: 'Step 4: Realistic Job Data', completed: true },
    { name: 'Step 5: Match Scoring Engine', completed: true },
    { name: 'Step 6: Daily Digest', completed: true },
    { name: 'Step 7: Status Tracking', completed: true },
    { name: 'Step 8: Test Checklist', completed: true }
  ];
  
  return `
    <div class="final-proof">
      <h1 class="final-proof__title">Project 1 — Job Notification Tracker</h1>
      
      <div class="project-status">
        <span class="project-status__badge project-status__badge--${status.toLowerCase().replace(' ', '-')}">${status}</span>
        ${shipped ? '<div class="completion-message">Project 1 Shipped Successfully.</div>' : ''}
      </div>
      
      <div class="step-summary">
        <h3 class="step-summary__title">Step Completion Summary</h3>
        ${steps.map(step => `
          <div class="step-item">
            <span class="step-item__name">${step.name}</span>
            <span class="step-item__status ${step.completed ? 'step-item__status--completed' : ''}">
              ${step.completed ? 'Completed' : 'Pending'}
            </span>
          </div>
        `).join('')}
      </div>
      
      <div class="artifact-form">
        <h3 class="artifact-form__title">Artifact Collection</h3>
        
        <div class="artifact-field">
          <label class="artifact-field__label">Lovable Project Link *</label>
          <input type="url" class="artifact-field__input" id="lovableLink" 
            placeholder="https://lovable.dev/projects/..." 
            value="${artifacts.lovableLink || ''}">
          <div class="artifact-field__error" id="lovableError"></div>
        </div>
        
        <div class="artifact-field">
          <label class="artifact-field__label">GitHub Repository Link *</label>
          <input type="url" class="artifact-field__input" id="githubLink" 
            placeholder="https://github.com/username/repo" 
            value="${artifacts.githubLink || ''}">
          <div class="artifact-field__error" id="githubError"></div>
        </div>
        
        <div class="artifact-field">
          <label class="artifact-field__label">Deployed URL (Vercel or equivalent) *</label>
          <input type="url" class="artifact-field__input" id="deployedUrl" 
            placeholder="https://your-project.vercel.app" 
            value="${artifacts.deployedUrl || ''}">
          <div class="artifact-field__error" id="deployedError"></div>
        </div>
        
        <button class="btn btn--primary btn--full" onclick="saveArtifacts()">Save Artifacts</button>
      </div>
      
      ${shipped ? `
        <div class="proof-actions">
          <button class="btn btn--primary" onclick="copyFinalSubmission()">Copy Final Submission</button>
        </div>
      ` : `
        <div class="banner">
          <p class="banner__text">Complete all requirements to enable final submission.</p>
          ${!allTestsPassed() ? '<a href="#/jt/07-test" class="btn btn--secondary">Complete Test Checklist</a>' : ''}
        </div>
      `}
    </div>
  `;
}

function saveArtifacts() {
  const lovableLink = document.getElementById('lovableLink').value.trim();
  const githubLink = document.getElementById('githubLink').value.trim();
  const deployedUrl = document.getElementById('deployedUrl').value.trim();
  
  let hasError = false;
  
  // Clear previous errors
  document.getElementById('lovableError').textContent = '';
  document.getElementById('githubError').textContent = '';
  document.getElementById('deployedError').textContent = '';
  
  // Validate URLs
  if (!isValidUrl(lovableLink)) {
    document.getElementById('lovableError').textContent = 'Please enter a valid URL';
    hasError = true;
  }
  
  if (!isValidUrl(githubLink)) {
    document.getElementById('githubError').textContent = 'Please enter a valid URL';
    hasError = true;
  }
  
  if (!isValidUrl(deployedUrl)) {
    document.getElementById('deployedError').textContent = 'Please enter a valid URL';
    hasError = true;
  }
  
  if (hasError) return;
  
  // Save artifacts
  saveProjectArtifacts({
    lovableLink,
    githubLink,
    deployedUrl
  });
  
  showToast('Artifacts saved successfully');
  router();
}

function copyFinalSubmission() {
  const artifacts = getProjectArtifacts();
  
  const text = `------------------------------------------
Job Notification Tracker — Final Submission

Lovable Project:
${artifacts.lovableLink}

GitHub Repository:
${artifacts.githubLink}

Live Deployment:
${artifacts.deployedUrl}

Core Features:
- Intelligent match scoring
- Daily digest simulation
- Status tracking
- Test checklist enforced
------------------------------------------`;
  
  navigator.clipboard.writeText(text).then(() => {
    showToast('Final submission copied to clipboard!');
  });
}

// Test Checklist page
function renderTestChecklist() {
  const testItems = [
    { id: 'test1', label: 'Preferences persist after refresh', hint: 'Set preferences in /settings, refresh page, verify they are still there' },
    { id: 'test2', label: 'Match score calculates correctly', hint: 'Check job cards show match % badges based on your preferences' },
    { id: 'test3', label: '"Show only matches" toggle works', hint: 'Enable toggle on /dashboard, verify only jobs above threshold show' },
    { id: 'test4', label: 'Save job persists after refresh', hint: 'Save a job, refresh page, verify it appears in /saved' },
    { id: 'test5', label: 'Apply opens in new tab', hint: 'Click Apply button, verify job URL opens in new tab' },
    { id: 'test6', label: 'Status update persists after refresh', hint: 'Change job status, refresh page, verify status is saved' },
    { id: 'test7', label: 'Status filter works correctly', hint: 'Set status filter to "Applied", verify only applied jobs show' },
    { id: 'test8', label: 'Digest generates top 10 by score', hint: 'Generate digest, verify top 10 jobs sorted by match score' },
    { id: 'test9', label: 'Digest persists for the day', hint: 'Generate digest, refresh page, verify same digest loads' },
    { id: 'test10', label: 'No console errors on main pages', hint: 'Open DevTools console, navigate all pages, verify no errors' }
  ];
  
  const checkedTests = getTestChecklist();
  const passedCount = checkedTests.filter(Boolean).length;
  const allPassed = passedCount === 10;
  
  return `
    <div class="test-checklist">
      <h1 class="test-checklist__title">Test Checklist</h1>
      
      <div class="test-summary">
        <div class="test-summary__count">Tests Passed: ${passedCount} / 10</div>
        ${!allPassed ? '<div class="test-summary__warning">Resolve all issues before shipping.</div>' : ''}
      </div>
      
      <div class="test-list">
        ${testItems.map((item, index) => `
          <div class="test-item">
            <input type="checkbox" class="test-item__checkbox" 
              id="${item.id}" 
              ${checkedTests[index] ? 'checked' : ''}
              onchange="toggleTestItem(${index})">
            <div class="test-item__content">
              <label class="test-item__label" for="${item.id}">${item.label}</label>
              <div class="test-item__hint">${item.hint}</div>
            </div>
          </div>
        `).join('')}
      </div>
      
      <div class="test-actions">
        <button class="btn btn--secondary" onclick="resetTestChecklist()">Reset Test Status</button>
        <a href="#/jt/08-ship" class="btn btn--primary">Proceed to Ship</a>
      </div>
    </div>
  `;
}

// Get test checklist
function getTestChecklist() {
  const checklist = JSON.parse(localStorage.getItem('jobTrackerTestChecklist') || '[]');
  // Ensure array has 10 items
  while (checklist.length < 10) checklist.push(false);
  return checklist;
}

// Toggle test item
function toggleTestItem(index) {
  const checklist = getTestChecklist();
  checklist[index] = !checklist[index];
  localStorage.setItem('jobTrackerTestChecklist', JSON.stringify(checklist));
  router();
}

// Reset test checklist
function resetTestChecklist() {
  localStorage.removeItem('jobTrackerTestChecklist');
  router();
}

// Check if all tests passed
function allTestsPassed() {
  const checklist = getTestChecklist();
  return checklist.every(item => item === true);
}

// Ship page
function renderShip() {
  if (!allTestsPassed()) {
    return `
      <div class="ship-locked">
        <h1 class="ship-locked__title">Ship Locked</h1>
        <div class="empty-state">
          <h2 class="empty-state__title">Complete all tests first</h2>
          <p class="ship-locked__message">You must pass all 10 tests in the checklist before shipping.</p>
          <a href="#/jt/07-test" class="btn btn--primary">Go to Test Checklist</a>
        </div>
      </div>
    `;
  }
  
  return `
    <div class="proof">
      <h1 class="proof__title">Ready to Ship</h1>
      <div class="empty-state">
        <h2 class="empty-state__title">All tests passed!</h2>
        <p class="empty-state__text">Job Notification Tracker is ready for deployment.</p>
      </div>
    </div>
  `;
}

// Update active navigation link
function updateActiveLink(path) {
  document.querySelectorAll('.nav__link').forEach(link => {
    link.classList.remove('nav__link--active');
    if (link.getAttribute('data-route') === path) {
      link.classList.add('nav__link--active');
    }
  });
}

// Show/hide navigation
function updateNavVisibility(path) {
  const nav = document.getElementById('mainNav');
  if (path === '/') {
    nav.style.display = 'none';
  } else {
    nav.style.display = 'block';
  }
}

// Router function
function router() {
  let path = window.location.hash.slice(1) || '/';
  
  const renderFunction = routes[path];
  
  if (renderFunction) {
    document.getElementById('app').innerHTML = window[renderFunction]();
    updateActiveLink(path);
    updateNavVisibility(path);
  } else {
    document.getElementById('app').innerHTML = '<div class="empty-state"><h2>404 - Not Found</h2></div>';
  }
}

// Hamburger menu toggle
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('nav__links--open');
});

// Close menu on link click (mobile)
document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', () => {
    document.getElementById('navLinks').classList.remove('nav__links--open');
  });
});

// Initialize router
window.addEventListener('hashchange', router);
window.addEventListener('load', router);
