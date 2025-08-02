// Global variables
let configEditor, promptEditor, promptPreviewEditor
let iterPromptEditor, generationResultEditor
let currentSelectedGeneration = null
let isGenerating = false
let generationCache = []

// Debug flag
const DEBUG = true

// Declare CodeMirror variable
const CodeMirror = window.CodeMirror

function debugLog(message, data = null) {
  if (DEBUG) {
    console.log(`[DEBUG] ${message}`, data || "")
  }
}

// Initialize when document is ready
document.addEventListener("DOMContentLoaded", () => {
  debugLog("DOM Content Loaded - Starting initialization...")

  try {
    initializeEditors()
    setupEventListeners()
    loadInitialData()
    startProgressPolling()
    updateStatus("Application initialized successfully", "success")
  } catch (error) {
    console.error("Initialization error:", error)
    updateStatus("Failed to initialize application", "error")
  }
})

// Initialize CodeMirror editors
function initializeEditors() {
  debugLog("Initializing CodeMirror editors...")

  try {
    // Config editor
    configEditor = CodeMirror(document.getElementById("configEditor"), {
      mode: "application/json",
      theme: "monokai",
      lineNumbers: true,
      autoCloseBrackets: true,
      matchBrackets: true,
      tabSize: 2,
      lineWrapping: true,
      extraKeys: {
        "Ctrl-S": () => updateConfig(),
      },
    })
    debugLog("Config editor initialized")

    // Prompt editor
    promptEditor = CodeMirror(document.getElementById("promptEditor"), {
      mode: "markdown",
      theme: "monokai",
      lineNumbers: true,
      lineWrapping: true,
      tabSize: 2,
      extraKeys: {
        "Ctrl-S": () => updatePrompt(),
      },
    })
    debugLog("Prompt editor initialized")

    // Prompt preview editor
    promptPreviewEditor = CodeMirror(document.getElementById("promptPreviewEditor"), {
      mode: "markdown",
      theme: "monokai",
      lineNumbers: true,
      lineWrapping: true,
      tabSize: 2,
      readOnly: true,
    })
    debugLog("Prompt preview editor initialized")

    // Iteration prompt editor
    iterPromptEditor = CodeMirror(document.getElementById("iterPromptEditor"), {
      mode: "markdown",
      theme: "monokai",
      lineNumbers: true,
      lineWrapping: true,
      tabSize: 2,
      extraKeys: {
        "Ctrl-S": () => saveIterPrompt(),
      },
    })
    debugLog("Iteration prompt editor initialized")

    // Generation result editor
    generationResultEditor = CodeMirror(document.getElementById("generationResultEditor"), {
      mode: "markdown",
      theme: "monokai",
      lineNumbers: true,
      lineWrapping: true,
      tabSize: 2,
      extraKeys: {
        "Ctrl-S": () => saveGenerationResult(),
      },
    })
    debugLog("Generation result editor initialized")

    // Set initial content for generation result
    generationResultEditor.setValue("Select a generation from the history to view and edit results...")

    debugLog("All editors initialized successfully")
  } catch (error) {
    console.error("Error initializing editors:", error)
    throw error
  }
}

// Setup event listeners
function setupEventListeners() {
  debugLog("Setting up event listeners...")

  try {
    // Prompt selection change
    const promptSelect = document.getElementById("promptSelect")
    if (promptSelect) {
      promptSelect.addEventListener("change", (e) => {
        debugLog("Prompt selection changed to:", e.target.value)
        loadPrompt(e.target.value)
      })
    }

    // Generation control buttons
    const startButton = document.getElementById("startButton")
    if (startButton) {
      startButton.addEventListener("click", () => {
        debugLog("Start button clicked")
        startGeneration()
      })
    }

    const singleIterButton = document.getElementById("singleIterButton")
    if (singleIterButton) {
      singleIterButton.addEventListener("click", () => {
        debugLog("Single iteration button clicked")
        startSingleIteration()
      })
    }

    // Iteration prompt buttons
    const saveIterPromptBtn = document.getElementById("saveIterPromptBtn")
    if (saveIterPromptBtn) {
      saveIterPromptBtn.addEventListener("click", () => {
        debugLog("Save iteration prompt button clicked")
        saveIterPrompt()
      })
    }

    const loadIterPromptBtn = document.getElementById("loadIterPromptBtn")
    if (loadIterPromptBtn) {
      loadIterPromptBtn.addEventListener("click", () => {
        debugLog("Load iteration prompt button clicked")
        loadIterPrompt()
      })
    }

    // Generation selection
    const generationSelect = document.getElementById("generationSelect")
    if (generationSelect) {
      generationSelect.addEventListener("change", () => {
        debugLog("Generation selection changed")
        showSelectedGeneration()
      })
    }

    // Save result button
    const saveResultButton = document.getElementById("saveResultButton")
    if (saveResultButton) {
      saveResultButton.addEventListener("click", () => {
        debugLog("Save result button clicked")
        saveGenerationResult()
      })
    }

    debugLog("Event listeners setup complete")
  } catch (error) {
    console.error("Error setting up event listeners:", error)
    throw error
  }
}

// Load initial data
async function loadInitialData() {
  debugLog("Loading initial data...")

  try {
    await loadConfig()
    await loadPrompt("template")
    await loadIterPrompt()
    await updateGenerationList()
    debugLog("Initial data loaded successfully")
  } catch (error) {
    console.error("Error loading initial data:", error)
    updateStatus("Failed to load initial data", "error")
  }
}

// API Calls with improved error handling
async function apiCall(endpoint, method = "GET", body = null) {
  debugLog(`Making API call: ${method} /api/${endpoint}`, body)
  showLoading(true)

  try {
    const options = {
      method,
      headers: {
        "Content-Type": "application/json",
      },
    }
    if (body) {
      options.body = JSON.stringify(body)
    }

    const response = await fetch(`/api/${endpoint}`, options)
    debugLog(`API response status: ${response.status}`)

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: response.statusText }))
      throw new Error(error.detail || `API call failed: ${response.statusText}`)
    }

    const result = await response.json()
    debugLog(`API call successful: ${method} /api/${endpoint}`, result)
    return result
  } catch (error) {
    console.error("API call error:", error)
    updateStatus(`Error: ${error.message}`, "error")
    throw error
  } finally {
    showLoading(false)
  }
}

// Loading indicator
function showLoading(show) {
  const spinner = document.getElementById("loadingSpinner")
  if (spinner) {
    if (show) {
      spinner.classList.remove("d-none")
    } else {
      spinner.classList.add("d-none")
    }
  }
}

// Configuration Management
async function loadConfig() {
  try {
    debugLog("Loading configuration...")
    const config = await apiCall("config")
    configEditor.setValue(JSON.stringify(config, null, 2))
    updateStatus("Configuration loaded successfully", "success")
  } catch (error) {
    updateStatus("Failed to load configuration", "error")
  }
}

async function updateConfig() {
  try {
    debugLog("Updating configuration...")
    const config = JSON.parse(configEditor.getValue())
    await apiCall("config", "POST", {
      config,
      save: true,
    })
    updateStatus("Configuration updated successfully", "success")
    refreshPromptPreview()
  } catch (error) {
    updateStatus("Failed to update configuration: " + error.message, "error")
  }
}

// Prompt Management
async function loadPrompt(templateName) {
  try {
    debugLog(`Loading prompt: ${templateName}`)
    const response = await apiCall(`prompt/${templateName}`)
    promptEditor.setValue(response.content)
    updateStatus(`Loaded ${templateName} prompt`, "success")
    refreshPromptPreview()
  } catch (error) {
    updateStatus(`Failed to load ${templateName} prompt`, "error")
  }
}

async function loadCurrentPrompt() {
  const templateName = document.getElementById("promptSelect").value
  await loadPrompt(templateName)
}

async function updatePrompt() {
  try {
    debugLog("Updating prompt...")
    const templateName = document.getElementById("promptSelect").value
    const content = promptEditor.getValue()
    await apiCall("prompt", "POST", {
      template_name: templateName,
      content,
    })
    updateStatus("Prompt updated successfully", "success")
    refreshPromptPreview()
  } catch (error) {
    updateStatus("Failed to update prompt", "error")
  }
}

// Prompt Preview
async function refreshPromptPreview() {
  try {
    debugLog("Refreshing prompt preview...")
    const response = await apiCall("prompt/preview")
    promptPreviewEditor.setValue(response.preview)
    updateStatus("Preview updated", "success")
  } catch (error) {
    updateStatus("Failed to update preview", "error")
  }
}

// Iteration Prompt Management
async function loadIterPrompt() {
  try {
    debugLog("Loading iteration prompt...")
    const response = await apiCall("prompt/iter-template")
    iterPromptEditor.setValue(response.content)
    updateStatus("Iteration prompt loaded", "success")
  } catch (error) {
    console.error("Failed to load iteration prompt:", error)
    updateStatus("Failed to load iteration prompt", "error")
    // Set default content if loading fails
    iterPromptEditor.setValue("# Iteration prompt template\n# Edit and save your template here...")
  }
}

async function saveIterPrompt() {
  try {
    debugLog("Saving iteration prompt...")
    const content = iterPromptEditor.getValue()
    await apiCall("prompt/iter-template", "POST", { content })
    updateStatus("Iteration prompt saved successfully", "success")
  } catch (error) {
    updateStatus("Failed to save iteration prompt", "error")
  }
}

// Generation Management
async function startGeneration() {
  try {
    if (isGenerating) {
      updateStatus("Generation already in progress", "warning")
      return
    }

    debugLog("Starting full generation...")
    await apiCall("generation/start", "POST")
    isGenerating = true
    document.getElementById("startButton").disabled = true
    document.getElementById("singleIterButton").disabled = true
    updateStatus("Full generation started", "success")
  } catch (error) {
    updateStatus("Failed to start generation", "error")
  }
}

async function startSingleIteration() {
  try {
    if (isGenerating) {
      updateStatus("Generation already in progress", "warning")
      return
    }

    debugLog("Starting single iteration...")
    await apiCall("generation/single", "POST")
    updateStatus("Single iteration completed", "success")

    // Refresh generation list after a short delay
    setTimeout(() => {
      updateGenerationList()
    }, 1000)
  } catch (error) {
    updateStatus("Failed to complete single iteration", "error")
  }
}

async function updateGenerationList() {
  try {
    debugLog("Updating generation list...")
    const response = await apiCall("generation/list")
    generationCache = response.generations.sort((a, b) => b.epoch - a.epoch || b.iteration - a.iteration)

    const select = document.getElementById("generationSelect")
    if (!select) {
      debugLog("Generation select element not found")
      return
    }

    select.innerHTML = ""

    if (generationCache.length === 0) {
      select.innerHTML = "<option disabled>No generations available</option>"
      generationResultEditor.setValue(
        'No generations available yet. Click "Generate Once" or "Start Full Generation" to begin.',
      )
      return
    }

    generationCache.forEach((gen) => {
      const option = document.createElement("option")
      option.value = `${gen.epoch}_${gen.iteration}`
      option.textContent = `Epoch ${gen.epoch}, Iteration ${gen.iteration}`
      select.appendChild(option)
    })

    // Show the latest generation by default
    if (generationCache.length > 0) {
      select.selectedIndex = 0
      showSelectedGeneration()
    }

    updateStatus(`Loaded ${generationCache.length} generations`, "success")
  } catch (error) {
    updateStatus("Failed to load generations", "error")
  }
}

function showSelectedGeneration() {
  const select = document.getElementById("generationSelect")
  if (!select) {
    debugLog("Generation select element not found")
    return
  }

  const selectedValue = select.value
  if (!selectedValue) {
    debugLog("No generation selected")
    return
  }

  debugLog("Showing selected generation:", selectedValue)

  const [epoch, iteration] = selectedValue.split("_").map(Number)
  const generation = generationCache.find((gen) => gen.epoch === epoch && gen.iteration === iteration)

  if (generation) {
    currentSelectedGeneration = { epoch, iteration }
    generationResultEditor.setValue(generation.content)
    document.getElementById("saveResultButton").style.display = "block"
    updateStatus(`Viewing Epoch ${epoch}, Iteration ${iteration}`, "info")
  } else {
    debugLog("Generation not found in cache")
  }
}

// Save Generation Result
async function saveGenerationResult() {
  try {
    if (!currentSelectedGeneration) {
      updateStatus("No generation selected", "warning")
      return
    }

    debugLog("Saving generation result...")
    const content = generationResultEditor.getValue()
    await apiCall("generation/save", "POST", {
      epoch: currentSelectedGeneration.epoch,
      iteration: currentSelectedGeneration.iteration,
      content: content,
    })
    updateStatus("Generation result saved successfully", "success")
    updateGenerationList()
  } catch (error) {
    updateStatus("Failed to save generation result", "error")
  }
}

// Query Management
async function submitQuery() {
  try {
    const queryInput = document.getElementById("queryInput")
    if (!queryInput) {
      updateStatus("Query input not found", "error")
      return
    }

    const query = queryInput.value.trim()

    if (!query) {
      updateStatus("Please enter a query", "warning")
      return
    }

    debugLog("Submitting query:", query)
    const response = await apiCall("query", "POST", { query })
    document.getElementById("queryResult").innerHTML = `<pre class="query-answer">${response.answer}</pre>`
    updateStatus("Query processed successfully", "success")

    // Clear input after successful query
    queryInput.value = ""
  } catch (error) {
    updateStatus("Failed to process query", "error")
  }
}

// Progress Monitoring
function startProgressPolling() {
  debugLog("Starting progress polling...")
  setInterval(async () => {
    if (isGenerating) {
      try {
        const progress = await apiCall("generation/progress")
        updateProgress(progress)
      } catch (error) {
        console.error("Progress polling error:", error)
      }
    }
  }, 2000)
}

function updateProgress(progress) {
  const percent = progress.total_iterations > 0 ? (progress.iteration / progress.total_iterations) * 100 : 0

  const progressBar = document.getElementById("generationProgress")
  if (progressBar) {
    progressBar.style.width = `${percent}%`
    progressBar.setAttribute("aria-valuenow", percent)
  }

  const statusElement = document.getElementById("generationStatus")
  if (statusElement) {
    statusElement.textContent = progress.status
  }

  if (progress.status === "idle") {
    isGenerating = false
    const startButton = document.getElementById("startButton")
    const singleIterButton = document.getElementById("singleIterButton")
    if (startButton) startButton.disabled = false
    if (singleIterButton) singleIterButton.disabled = false
    updateGenerationList()
  }
}

// Status Updates
function updateStatus(message, type = "info") {
  const statusText = document.getElementById("statusText")
  const lastUpdate = document.getElementById("lastUpdate")

  if (statusText) {
    statusText.textContent = message
  }

  if (lastUpdate) {
    lastUpdate.textContent = new Date().toLocaleTimeString()
  }

  // Remove all existing status classes
  if (statusText) {
    statusText.classList.remove("text-success", "text-danger", "text-warning", "text-info")

    // Add appropriate status class
    switch (type) {
      case "success":
        statusText.classList.add("text-success")
        break
      case "error":
        statusText.classList.add("text-danger")
        break
      case "warning":
        statusText.classList.add("text-warning")
        break
      default:
        statusText.classList.add("text-info")
    }
  }

  debugLog(`Status: ${message} (${type})`)
}

// Initialize connection status
function updateConnectionStatus() {
  const status = document.getElementById("connectionStatus")
  if (!status) return

  apiCall("config")
    .then(() => {
      status.textContent = "Connected"
      status.className = "badge bg-success"
    })
    .catch(() => {
      status.textContent = "Disconnected"
      status.className = "badge bg-danger"
    })
}

// Check connection status periodically
setInterval(updateConnectionStatus, 30000)

// Global error handler
window.addEventListener("error", (event) => {
  console.error("Global error:", event.error)
  updateStatus("An unexpected error occurred", "error")
})

// Global unhandled promise rejection handler
window.addEventListener("unhandledrejection", (event) => {
  console.error("Unhandled promise rejection:", event.reason)
  updateStatus("An unexpected error occurred", "error")
})
