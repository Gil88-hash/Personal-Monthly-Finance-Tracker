class FinanceTracker {
    constructor() {
        this.currentDate = new Date();
        this.transactions = this.loadTransactions();
        this.budgets = this.loadBudgets();
        this.initializeApp();
        this.bindEvents();
        this.setupKeyboardNavigation();
    }

    initializeApp() {
        this.updateMonthDisplay();
        this.setDefaultDate();
        this.loadCurrentBudget();
        this.renderTransactions();
        this.updateSummary();
    }

    bindEvents() {
        document.getElementById('prevMonth').addEventListener('click', () => this.changeMonth(-1));
        document.getElementById('nextMonth').addEventListener('click', () => this.changeMonth(1));
        document.getElementById('transactionForm').addEventListener('submit', (e) => this.addTransaction(e));
        document.getElementById('filterType').addEventListener('change', () => this.renderTransactions());
        document.getElementById('filterCategory').addEventListener('change', () => this.renderTransactions());
        document.getElementById('setBudget').addEventListener('click', () => this.setBudget());
        
        // Add keyboard event listeners for month navigation
        document.getElementById('prevMonth').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.changeMonth(-1);
            }
        });
        
        document.getElementById('nextMonth').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.changeMonth(1);
            }
        });
    }

    changeMonth(direction) {
        this.currentDate.setMonth(this.currentDate.getMonth() + direction);
        this.updateMonthDisplay();
        this.loadCurrentBudget();
        this.renderTransactions();
        this.updateSummary();
        
        // Announce month change
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthYear = `${monthNames[this.currentDate.getMonth()]} ${this.currentDate.getFullYear()}`;
        this.announceToScreenReader(`Viewing ${monthYear}`, 'polite');
    }

    updateMonthDisplay() {
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthYear = `${monthNames[this.currentDate.getMonth()]} ${this.currentDate.getFullYear()}`;
        document.getElementById('currentMonth').textContent = monthYear;
    }

    setDefaultDate() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('date').value = today;
    }

    addTransaction(e) {
        e.preventDefault();
        
        const description = document.getElementById('description').value.trim();
        const amount = parseFloat(document.getElementById('amount').value);
        const category = document.getElementById('category').value;
        const type = document.getElementById('type').value;
        const date = document.getElementById('date').value;

        if (!description || !amount || !category || !type || !date) {
            this.announceToScreenReader('Please fill in all fields', 'assertive');
            // Focus on the first empty field
            const fields = ['description', 'amount', 'category', 'type', 'date'];
            for (const field of fields) {
                const element = document.getElementById(field);
                if (!element.value) {
                    element.focus();
                    break;
                }
            }
            return;
        }

        const transaction = {
            id: Date.now(),
            description,
            amount: Math.abs(amount),
            category,
            type,
            date: new Date(date)
        };

        this.transactions.push(transaction);
        this.saveTransactions();
        this.renderTransactions();
        this.updateSummary();
        this.clearForm();
        
        // Announce successful addition
        this.announceToScreenReader(`Transaction added: ${type} of $${transaction.amount.toFixed(2)} for ${description}`, 'polite');
    }

    deleteTransaction(id) {
        const transaction = this.transactions.find(t => t.id === id);
        if (transaction) {
            this.transactions = this.transactions.filter(t => t.id !== id);
            this.saveTransactions();
            this.renderTransactions();
            this.updateSummary();
            
            // Announce deletion
            this.announceToScreenReader(`Transaction deleted: ${transaction.description}`, 'polite');
        }
    }

    clearForm() {
        document.getElementById('transactionForm').reset();
        this.setDefaultDate();
    }

    getMonthTransactions() {
        return this.transactions.filter(transaction => {
            const transactionDate = new Date(transaction.date);
            return transactionDate.getMonth() === this.currentDate.getMonth() &&
                   transactionDate.getFullYear() === this.currentDate.getFullYear();
        });
    }

    renderTransactions() {
        const monthTransactions = this.getMonthTransactions();
        const typeFilter = document.getElementById('filterType').value;
        const categoryFilter = document.getElementById('filterCategory').value;

        let filteredTransactions = monthTransactions;

        if (typeFilter !== 'all') {
            filteredTransactions = filteredTransactions.filter(t => t.type === typeFilter);
        }

        if (categoryFilter !== 'all') {
            filteredTransactions = filteredTransactions.filter(t => t.category === categoryFilter);
        }

        filteredTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));

        const transactionsList = document.getElementById('transactionsList');
        
        if (filteredTransactions.length === 0) {
            transactionsList.innerHTML = '<div class="no-transactions" role="status" aria-live="polite">No transactions found for the selected filters.</div>';
            return;
        }
        
        // Announce filter results
        const resultCount = filteredTransactions.length;
        this.announceToScreenReader(`Showing ${resultCount} transaction${resultCount !== 1 ? 's' : ''}`, 'polite');

        transactionsList.innerHTML = filteredTransactions.map((transaction, index) => {
            const formattedDate = new Date(transaction.date).toLocaleDateString();
            const amountClass = transaction.type === 'income' ? 'income' : 'expense';
            const amountPrefix = transaction.type === 'income' ? '+' : '-';
            const ariaLabel = `${transaction.description}, ${transaction.category}, ${formattedDate}, ${amountPrefix}$${transaction.amount.toFixed(2)}`;
            
            return `
                <div class="transaction-item" role="article" aria-label="${ariaLabel}" tabindex="0">
                    <div class="transaction-details">
                        <div class="transaction-description">${this.escapeHtml(transaction.description)}</div>
                        <div class="transaction-meta">
                            <span class="transaction-category">${transaction.category}</span>
                            <span class="transaction-date">
                                <time datetime="${transaction.date.toISOString().split('T')[0]}">${formattedDate}</time>
                            </span>
                        </div>
                    </div>
                    <div class="transaction-amount ${amountClass}" aria-label="${transaction.type} of ${transaction.amount.toFixed(2)} dollars">
                        ${amountPrefix}$${transaction.amount.toFixed(2)}
                    </div>
                    <button class="delete-btn" 
                            onclick="financeTracker.deleteTransaction(${transaction.id})"
                            aria-label="Delete transaction: ${this.escapeHtml(transaction.description)}"
                            data-transaction-id="${transaction.id}">
                        Delete
                    </button>
                </div>
            `;
        }).join('');
        
        // Add keyboard navigation for transaction items
        this.setupTransactionKeyboardNavigation();
    }

    updateSummary() {
        const monthTransactions = this.getMonthTransactions();
        
        const totalIncome = monthTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const totalExpenses = monthTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);
        
        const balance = totalIncome - totalExpenses;

        document.getElementById('totalIncome').textContent = `$${totalIncome.toFixed(2)}`;
        document.getElementById('totalExpenses').textContent = `$${totalExpenses.toFixed(2)}`;
        document.getElementById('balance').textContent = `$${balance.toFixed(2)}`;

        const balanceElement = document.getElementById('balance');
        const balanceCard = balanceElement.closest('.summary-card');
        
        balanceCard.style.background = balance >= 0 
            ? 'linear-gradient(135deg, #00695c 0%, #00838f 100%)'
            : 'linear-gradient(135deg, #c2185b 0%, #ad1457 100%)';
        
        // Update aria-label for balance with status
        const balanceStatus = balance >= 0 ? 'positive' : 'negative';
        document.getElementById('balance').setAttribute('aria-label', `Balance: $${balance.toFixed(2)}, ${balanceStatus}`);
        
        this.updateBudgetSummary(totalExpenses);
    }

    saveTransactions() {
        localStorage.setItem('financeTrackerTransactions', JSON.stringify(this.transactions));
    }

    loadTransactions() {
        const saved = localStorage.getItem('financeTrackerTransactions');
        if (saved) {
            return JSON.parse(saved).map(t => ({
                ...t,
                date: new Date(t.date)
            }));
        }
        return [];
    }

    setBudget() {
        const budgetAmount = parseFloat(document.getElementById('budgetAmount').value);
        
        if (!budgetAmount || budgetAmount <= 0) {
            this.announceToScreenReader('Please enter a valid budget amount', 'assertive');
            document.getElementById('budgetAmount').focus();
            return;
        }

        const monthKey = `${this.currentDate.getFullYear()}-${this.currentDate.getMonth()}`;
        this.budgets[monthKey] = budgetAmount;
        this.saveBudgets();
        
        document.getElementById('budgetAmount').value = '';
        this.updateBudgetStatus(budgetAmount);
        this.updateSummary();
        
        this.announceToScreenReader(`Budget set to $${budgetAmount.toFixed(2)} for current month`, 'polite');
    }

    loadCurrentBudget() {
        const monthKey = `${this.currentDate.getFullYear()}-${this.currentDate.getMonth()}`;
        const budget = this.budgets[monthKey];
        
        if (budget) {
            this.updateBudgetStatus(budget);
        } else {
            document.getElementById('budgetStatus').textContent = '';
        }
    }

    updateBudgetStatus(budget) {
        const statusElement = document.getElementById('budgetStatus');
        statusElement.textContent = `Monthly Budget: $${budget.toFixed(2)}`;
    }

    updateBudgetSummary(totalExpenses) {
        const monthKey = `${this.currentDate.getFullYear()}-${this.currentDate.getMonth()}`;
        const budget = this.budgets[monthKey];
        const summaryElement = document.getElementById('budgetSummary');
        const summaryCard = summaryElement.closest('.summary-card');
        
        if (!budget) {
            summaryElement.textContent = 'No budget set';
            summaryCard.style.background = 'linear-gradient(135deg, #9e9e9e 0%, #757575 100%)';
            return;
        }

        const remaining = budget - totalExpenses;
        const percentageSpent = (totalExpenses / budget) * 100;
        
        if (remaining >= 0) {
            summaryElement.textContent = `$${remaining.toFixed(2)} remaining`;
            if (percentageSpent <= 75) {
                summaryCard.style.background = 'linear-gradient(135deg, #388e3c 0%, #2e7d32 100%)';
            } else {
                summaryCard.style.background = 'linear-gradient(135deg, #f57c00 0%, #ef6c00 100%)';
            }
        } else {
            const overspent = Math.abs(remaining);
            summaryElement.textContent = `$${overspent.toFixed(2)} overspent`;
            summaryCard.style.background = 'linear-gradient(135deg, #c62828 0%, #b71c1c 100%)';
        }
        
        summaryElement.setAttribute('aria-label', 
            remaining >= 0 ? 
            `Budget status: $${remaining.toFixed(2)} remaining, ${percentageSpent.toFixed(1)}% of budget spent` :
            `Budget status: $${Math.abs(remaining).toFixed(2)} overspent, ${percentageSpent.toFixed(1)}% of budget spent`
        );
    }

    saveBudgets() {
        localStorage.setItem('financeTrackerBudgets', JSON.stringify(this.budgets));
    }

    loadBudgets() {
        const saved = localStorage.getItem('financeTrackerBudgets');
        if (saved) {
            return JSON.parse(saved);
        }
        return {};
    }
}

let financeTracker;

document.addEventListener('DOMContentLoaded', () => {
    financeTracker = new FinanceTracker();
});

// Add methods to FinanceTracker class
FinanceTracker.prototype.announceToScreenReader = function(message, priority = 'polite') {
    const statusElement = document.getElementById('form-status');
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.setAttribute('aria-live', priority);
        
        // Clear the message after a delay
        setTimeout(() => {
            statusElement.textContent = '';
        }, 3000);
    }
};

FinanceTracker.prototype.escapeHtml = function(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

FinanceTracker.prototype.setupKeyboardNavigation = function() {
    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Alt + Left Arrow: Previous month
        if (e.altKey && e.key === 'ArrowLeft') {
            e.preventDefault();
            this.changeMonth(-1);
        }
        // Alt + Right Arrow: Next month
        else if (e.altKey && e.key === 'ArrowRight') {
            e.preventDefault();
            this.changeMonth(1);
        }
        // Alt + N: Focus on new transaction form
        else if (e.altKey && e.key === 'n') {
            e.preventDefault();
            document.getElementById('description').focus();
        }
    });
};

FinanceTracker.prototype.setupTransactionKeyboardNavigation = function() {
    const transactionItems = document.querySelectorAll('.transaction-item');
    
    transactionItems.forEach((item, index) => {
        item.addEventListener('keydown', (e) => {
            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    const nextItem = transactionItems[index + 1];
                    if (nextItem) nextItem.focus();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    const prevItem = transactionItems[index - 1];
                    if (prevItem) prevItem.focus();
                    break;
                case 'Delete':
                case 'Backspace':
                    e.preventDefault();
                    const deleteBtn = item.querySelector('.delete-btn');
                    if (deleteBtn && confirm('Are you sure you want to delete this transaction?')) {
                        const transactionId = deleteBtn.getAttribute('data-transaction-id');
                        this.deleteTransaction(parseInt(transactionId));
                    }
                    break;
                case 'Enter':
                case ' ':
                    e.preventDefault();
                    const deleteButton = item.querySelector('.delete-btn');
                    if (deleteButton) deleteButton.focus();
                    break;
            }
        });
    });
};