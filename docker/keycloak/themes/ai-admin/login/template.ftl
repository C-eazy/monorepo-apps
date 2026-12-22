<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false>
<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${msg("loginTitle",(realm.displayName!''))}</title>
    <link href="${url.resourcesPath}/css/login.css" rel="stylesheet" />
</head>
<body>
<div class="page">
    <aside class="intro">
        <div class="mark" aria-hidden="true">AI</div>
        <p class="product">${(realm.displayName!'AI Admin')}</p>
        <h2>${msg("brandLead")}</h2>
        <ul>
            <li>
                <strong>Studio</strong>
                <span>${msg("brandStudio")}</span>
            </li>
            <li>
                <strong>${msg("brandAdminTitle")}</strong>
                <span>${msg("brandAdmin")}</span>
            </li>
        </ul>
    </aside>

    <main class="panel">
        <section class="card">
            <#if realm.internationalizationEnabled && locale.supported?size gt 1>
                <div class="locales">
                    <#list locale.supported as l>
                        <a href="${l.url}" class="<#if l.label == locale.current>current</#if>">${l.label}</a>
                    </#list>
                </div>
            </#if>

            <#if auth?has_content && auth.showUsername() && !auth.showResetCredentials()>
                <div class="attempt">
                    <span>${auth.attemptedUsername}</span>
                    <a href="${url.loginRestartFlowUrl}">${msg("restartLoginTooltip")}</a>
                </div>
            <#else>
                <h1 id="kc-page-title"><#nested "header"></h1>
            </#if>

            <#if displayRequiredFields>
                <p class="required-note"><span>*</span> ${msg("requiredFields")}</p>
            </#if>

            <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
                <p class="message ${message.type}" role="alert">${kcSanitize(message.summary)?no_esc}</p>
            </#if>

            <div class="form">
                <#nested "form">
            </div>

            <#if auth?has_content && auth.showTryAnotherWayLink()>
                <form action="${url.loginAction}" method="post">
                    <input type="hidden" name="tryAnotherWay" value="on"/>
                    <button class="text-button" type="submit">${msg("doTryAnotherWay")}</button>
                </form>
            </#if>

            <#nested "socialProviders">

            <#if displayInfo>
                <div class="info">
                    <#nested "info">
                </div>
            </#if>
        </section>
    </main>
</div>
</body>
</html>
</#macro>
