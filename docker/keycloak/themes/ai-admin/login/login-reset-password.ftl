<#import "template.ftl" as layout>
<@layout.registrationLayout displayInfo=true displayMessage=!messagesPerField.existsError('username'); section>
    <#if section = "header">
        ${msg("emailForgotTitle")}
    <#elseif section = "form">
        <form id="kc-reset-password-form" action="${url.loginAction}" method="post">
            <label for="username"><#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if></label>
            <input type="text" id="username" name="username" autofocus value="${(auth.attemptedUsername!'')}"
                   aria-invalid="<#if messagesPerField.existsError('username')>true</#if>" dir="ltr" />
            <#if messagesPerField.existsError('username')>
                <p class="field-error" role="alert">${kcSanitize(messagesPerField.get('username'))?no_esc}</p>
            </#if>
            <p class="links"><a href="${url.loginUrl}">${kcSanitize(msg("backToLogin"))?no_esc}</a></p>
            <input type="submit" value="${msg("doSubmit")}" />
        </form>
    <#elseif section = "info">
        <#if realm.duplicateEmailsAllowed>
            ${msg("emailInstructionUsername")}
        <#else>
            ${msg("emailInstruction")}
        </#if>
    </#if>
</@layout.registrationLayout>
